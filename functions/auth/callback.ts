import { neon } from '@neondatabase/serverless';

interface CfEnv {
  DATABASE_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  SUPER_ADMIN_EMAIL?: string;
  APP_URL?: string;
}

interface PagesContext {
  request: Request;
  env: CfEnv;
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return out;
}

async function hmacSign(data: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  let bin = '';
  for (const b of new Uint8Array(mac)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function signToken(payload: Record<string, unknown>, secret: string, ttlSec: number): Promise<string> {
  const json = JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec });
  const encoded = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sig = await hmacSign(encoded, secret);
  return `${encoded}.${sig}`;
}

async function verifyToken<T extends Record<string, unknown>>(token: string | undefined, secret: string): Promise<T | null> {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = await hmacSign(encoded, secret);
  if (expected !== sig) return null;
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(decodeURIComponent(escape(atob(padded)))) as T & { exp?: number };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

function popupHtml(ok: boolean, returnTo: string, error?: string, sessionToken?: string): string {
  const safeReturn = returnTo.startsWith('/') && !returnTo.startsWith('//') ? returnTo : '/';
  const payload = JSON.stringify({
    type: ok ? 'CRUXLY_OAUTH_SUCCESS' : 'CRUXLY_OAUTH_ERROR',
    returnTo: safeReturn,
    error: error || null,
    sessionToken: ok ? sessionToken || null : null,
  });
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"/><title>Cruxly Sign-In</title></head>
<body style="font-family:'Times New Roman',serif;background:#24020A;color:#FBF9F4;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;">
  <div style="border:1px solid #D4AF37;background:#3C0612;padding:24px 28px;max-width:420px;">
    <h1 style="color:#E5C158;font-size:20px;margin:0 0 8px;">${ok ? 'Signed in to Cruxly' : 'Sign-In Could Not Complete'}</h1>
    <p style="margin:0;font-size:14px;">${ok ? 'Returning to your editorial desk...' : (error || 'Authentication failed.').replace(/</g, '&lt;')}</p>
  </div>
  <script>
    (function(){
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        try { window.opener.postMessage(data, window.location.origin); } catch(e) {}
        setTimeout(function(){ window.close(); }, 350);
      } else {
        window.location.replace(data.returnTo || '/');
      }
    })();
  </script>
</body></html>`;
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get('code') || '';
  const state = url.searchParams.get('state') || '';
  const errParam = url.searchParams.get('error') || '';

  const secret = env.SESSION_SECRET || env.GOOGLE_CLIENT_SECRET || 'cruxly-edge-secret';
  const cookies = parseCookies(request.headers.get('Cookie'));
  const headers = new Headers({ 'Content-Type': 'text/html; charset=utf-8' });
  headers.append('Set-Cookie', 'cruxly_oauth_nonce=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0');

  if (errParam) {
    return new Response(popupHtml(false, '/', `Google sign-in cancelled (${errParam}).`), { status: 200, headers });
  }

  const parsedState = await verifyToken<{ nonce: string; returnTo: string }>(state, secret);
  if (!parsedState || !cookies.cruxly_oauth_nonce || parsedState.nonce !== cookies.cruxly_oauth_nonce) {
    return new Response(popupHtml(false, '/', 'Invalid or expired OAuth state.'), { status: 400, headers });
  }

  if (!code || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.DATABASE_URL) {
    return new Response(popupHtml(false, parsedState.returnTo, 'Missing OAuth or Database configuration on Cloudflare Pages.'), { status: 200, headers });
  }

  const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
  const redirectUri = `${origin}/auth/callback`;

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID.trim(),
        client_secret: env.GOOGLE_CLIENT_SECRET.trim(),
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      return new Response(popupHtml(false, parsedState.returnTo, 'Google token exchange failed. Check your Authorised Redirect URI.'), { status: 200, headers });
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await userRes.json()) as { email?: string; name?: string };
    if (!profile.email) {
      return new Response(popupHtml(false, parsedState.returnTo, 'Google account missing email.'), { status: 200, headers });
    }

    const email = profile.email.trim().toLowerCase();
    const superAdmin = (env.SUPER_ADMIN_EMAIL || 'cjoy.socialm@gmail.com').trim().toLowerCase();
    const isSuper = email === superAdmin;
    const sql = neon(env.DATABASE_URL);

    await sql`
      INSERT INTO users (email, display_name, account_status, roles, is_super_admin, approved_by, approved_at)
      VALUES (
        ${email},
        ${profile.name || email.split('@')[0]},
        ${isSuper ? 'approved' : 'pending'},
        ${isSuper ? ['super_admin'] : ['reader']},
        ${isSuper},
        ${isSuper ? 'system_bootstrap' : null},
        ${isSuper ? new Date().toISOString() : null}
      )
      ON CONFLICT (email) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        account_status = CASE WHEN ${isSuper} THEN 'approved' ELSE users.account_status END,
        is_super_admin = CASE WHEN ${isSuper} THEN TRUE ELSE users.is_super_admin END
    `;
    await sql`INSERT INTO user_preferences (user_email) VALUES (${email}) ON CONFLICT (user_email) DO NOTHING`;

    const sessionToken = await signToken({ email }, secret, 7 * 24 * 60 * 60);
    headers.append(
      'Set-Cookie',
      `cruxly_session=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${7 * 24 * 60 * 60}`,
    );
    return new Response(popupHtml(true, parsedState.returnTo, undefined, sessionToken), { status: 200, headers });
  } catch {
    return new Response(popupHtml(false, parsedState.returnTo, 'Unexpected OAuth callback error.'), { status: 200, headers });
  }
}
