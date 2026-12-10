import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const RUNTIME_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.GOOGLE_CLIENT_SECRET ||
    process.env.GEMINI_API_KEY ||
    RUNTIME_FALLBACK_SECRET
  );
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function getAppUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

export function getOAuthCallbackUrl(req: Request): string {
  return `${getAppUrl(req)}/auth/callback`;
}

export function signPayload(payload: Record<string, unknown>, ttlSeconds: number): string {
  const body = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedPayload<T extends Record<string, unknown>>(token: string | undefined): T | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T & { exp?: number };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setCrossSiteCookie(res: Response, name: string, value: string, maxAgeMs: number): void {
  // Always SameSite=None; Secure; HttpOnly (NO Partitioned attribute per iframe OAuth rules)
  res.cookie(name, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearCrossSiteCookie(res: Response, name: string): void {
  res.clearCookie(name, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
  });
}

export function isTrustedOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  if (!origin && !referer) return true;
  const allowedOrigin = new URL(getAppUrl(req)).origin;
  try {
    if (origin && new URL(origin).origin === allowedOrigin) return true;
    if (referer && new URL(referer).origin === allowedOrigin) return true;
  } catch {
    return false;
  }
  // Allow same-host match when running inside AI Studio preview proxies
  const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host');
  if (host) {
    try {
      if (origin && new URL(origin).host === host) return true;
      if (referer && new URL(referer).host === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function sanitizeReturnTo(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';
  return trimmed;
}

export function renderOAuthCallbackHtml(options: {
  ok: boolean;
  returnTo: string;
  error?: string;
  sessionToken?: string;
}): string {
  const safeReturnTo = sanitizeReturnTo(options.returnTo);
  const payload = JSON.stringify({
    type: options.ok ? 'CRUXLY_OAUTH_SUCCESS' : 'CRUXLY_OAUTH_ERROR',
    returnTo: safeReturnTo,
    error: options.error || null,
    sessionToken: options.ok ? options.sessionToken || null : null,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Cruxly Sign-In</title>
  <style>
    body {
      font-family: "Times New Roman", Georgia, serif;
      background: #24020A;
      color: #FBF9F4;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      text-align: center;
      padding: 24px;
    }
    .box {
      border: 1px solid #D4AF37;
      background: #3C0612;
      padding: 28px 32px;
      max-width: 420px;
    }
    h1 { color: #E5C158; font-size: 22px; margin: 0 0 10px; }
    p { font-size: 15px; line-height: 1.5; margin: 0; }
  </style>
</head>
<body>
  <div class="box">
    <h1>${options.ok ? 'Signed in to Cruxly' : 'Sign-In Could Not Complete'}</h1>
    <p>${
      options.ok
        ? 'Returning you to your editorial desk...'
        : (options.error || 'Authentication failed. You may close this window and try again.').replace(/</g, '&lt;')
    }</p>
  </div>
  <script>
    (function () {
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        try {
          window.opener.postMessage(data, window.location.origin);
        } catch (e) {
          // Do not broadcast session tokens to untrusted origins
        }
        setTimeout(function () { window.close(); }, 350);
      } else {
        window.location.replace(data.returnTo || '/');
      }
    })();
  </script>
</body>
</html>`;
}
