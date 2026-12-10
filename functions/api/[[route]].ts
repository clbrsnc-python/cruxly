import { neon } from '@neondatabase/serverless';

interface CfEnv {
  DATABASE_URL: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
  SUPER_ADMIN_EMAIL?: string;
  APP_URL?: string;
  GITHUB_DISPATCH_TOKEN?: string;
  GITHUB_REPO?: string;
}

interface PagesContext {
  request: Request;
  env: CfEnv;
  params: Record<string, string | string[]>;
}

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders },
  });
}

function parseCookies(cookieHeader: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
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
  const text = JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec });
  const encoded = btoa(unescape(encodeURIComponent(text)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sig = await hmacSign(encoded, secret);
  return `${encoded}.${sig}`;
}

async function verifySessionEmail(token: string | undefined, secret: string): Promise<string | null> {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = await hmacSign(encoded, secret);
  if (expected !== sig) return null;
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(decodeURIComponent(escape(atob(padded)))) as { email?: string; exp?: number };
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded.email || null;
  } catch {
    return null;
  }
}

function hasRole(user: { is_super_admin?: boolean; roles?: string[] } | null, allowed: string[]): boolean {
  if (!user) return false;
  if (user.is_super_admin || (user.roles || []).includes('super_admin')) return true;
  return allowed.some((r) => (user.roles || []).includes(r));
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (!env.DATABASE_URL) {
    return json({ error: 'DATABASE_URL secret is not configured in Cloudflare Pages.' }, 500);
  }

  const sql = neon(env.DATABASE_URL);
  const cookies = parseCookies(request.headers.get('Cookie'));
  const sessionSecret = env.SESSION_SECRET || env.GOOGLE_CLIENT_SECRET || 'cruxly-edge-secret';
  const authHeader = request.headers.get('Authorization') || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const sessionEmail = await verifySessionEmail(cookies.cruxly_session || bearer, sessionSecret);
  const origin = (env.APP_URL || url.origin).replace(/\/+$/, '');
  const callbackUrl = `${origin}/auth/callback`;

  interface CfUser {
    id: string;
    email: string;
    display_name: string;
    account_status: string;
    roles: string[];
    is_super_admin: boolean;
    onboarding_completed: boolean;
    created_at: string;
  }

  let currentUser: CfUser | null = null;

  if (sessionEmail) {
    const rows = await sql`
      SELECT id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, created_at
      FROM users WHERE email = ${sessionEmail} LIMIT 1
    `;
    currentUser = rows.length ? (rows[0] as unknown as CfUser) : null;
  }

  const isApproved = Boolean(currentUser && (currentUser.account_status === 'approved' || currentUser.is_super_admin));

  // ---------- AUTH ROUTES ----------
  if (route === 'auth/session' && method === 'GET') {
    let preferences = null;
    if (currentUser) {
      const pRows = await sql`SELECT * FROM user_preferences WHERE user_email = ${currentUser.email} LIMIT 1`;
      preferences = pRows[0] || null;
    }
    return json({
      authenticated: Boolean(currentUser),
      oauthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      databaseMode: 'neon',
      callbackUrl,
      user: currentUser,
      preferences,
    });
  }

  if (route === 'auth/url' && method === 'GET') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return json({ error: 'Google OAuth not configured on Cloudflare Pages.', oauthConfigured: false, callbackUrl }, 503);
    }
    const nonceBytes = new Uint8Array(24);
    crypto.getRandomValues(nonceBytes);
    const nonce = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const returnTo = url.searchParams.get('returnTo') || '/';
    const signedState = await signToken({ nonce, returnTo }, sessionSecret, 600);

    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: signedState,
      prompt: 'select_account',
      access_type: 'online',
    });

    return json(
      {
        url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
        startUrl: `/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`,
        callbackUrl,
      },
      200,
      { 'Set-Cookie': `cruxly_oauth_nonce=${nonce}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600` },
    );
  }

  if (route === 'auth/google/start' && method === 'GET') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return json({ error: 'Google OAuth not configured on Cloudflare Pages.' }, 503);
    }
    const nonceBytes = new Uint8Array(24);
    crypto.getRandomValues(nonceBytes);
    const nonce = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const returnTo = url.searchParams.get('returnTo') || '/';
    const signedState = await signToken({ nonce, returnTo }, sessionSecret, 600);
    const params = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: signedState,
      prompt: 'select_account',
      access_type: 'online',
    });
    return new Response(null, {
      status: 302,
      headers: {
        Location: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
        'Set-Cookie': `cruxly_oauth_nonce=${nonce}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600`,
      },
    });
  }

  if (route === 'auth/logout' && method === 'POST') {
    return json({ ok: true }, 200, {
      'Set-Cookie': 'cruxly_session=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0',
    });
  }

  // ---------- PUBLIC & META ----------
  if (route === 'public/frontpage' && method === 'GET') {
    const [stories, genres, sources] = await Promise.all([
      sql`
        SELECT id, headline_en, primary_genre, secondary_genres, geography, state_name, edition_slot,
               is_breaking, published_at, expires_at, status,
               json_build_object('brief', LEFT(summary_en->>'brief', 220), 'standard', LEFT(summary_en->>'brief', 220)) AS summary_en,
               '[]'::json AS references
        FROM stories
        WHERE status = 'published' AND expires_at > NOW()
        ORDER BY is_breaking DESC, published_at DESC
        LIMIT 3
      `,
      sql`SELECT COUNT(*) AS c FROM genres WHERE is_active = TRUE`,
      sql`SELECT COUNT(*) AS c FROM sources WHERE is_active = TRUE`,
    ]);
    return json({
      stories,
      totalPublished: stories.length,
      activeGenresCount: Number((genres[0] as { c?: number })?.c ?? 12),
      activeSourcesCount: Number((sources[0] as { c?: number })?.c ?? 7),
    });
  }

  if (route === 'meta' && method === 'GET') {
    const [genres, sources] = await Promise.all([
      sql`SELECT id, name_en, name_bn, is_active FROM genres WHERE is_active = TRUE ORDER BY id ASC`,
      sql`SELECT id, name, language, default_geography, is_active, legal_status FROM sources ORDER BY is_active DESC, name ASC`,
    ]);
    return json({ genres, sources });
  }

  // ---------- STORIES ----------
  if (route === 'stories/latest-marker' && method === 'GET') {
    if (!currentUser) return json({ error: 'Unauthorized' }, 401);
    const rows = await sql`
      SELECT id, published_at, (SELECT COUNT(*) FROM stories WHERE status = 'published' AND expires_at > NOW()) AS count
      FROM stories WHERE status = 'published' AND expires_at > NOW()
      ORDER BY published_at DESC LIMIT 1
    `;
    const first = rows[0] as { id?: string; published_at?: string; count?: number } | undefined;
    return json(
      { latestId: first?.id ?? null, latestPublishedAt: first?.published_at ?? null, count: Number(first?.count ?? 0) },
      200,
      { 'Cache-Control': 'private, max-age=180' },
    );
  }

  if (route === 'stories' && method === 'GET') {
    if (!currentUser) return json({ error: 'Unauthorized' }, 401);
    const edition = url.searchParams.get('edition') || '';
    const geography = url.searchParams.get('geography') || '';
    const genre = url.searchParams.get('genre') || '';
    const source = url.searchParams.get('source') || '';
    const keyword = (url.searchParams.get('keyword') || '').trim().toLowerCase();
    const dateFrom = isApproved ? url.searchParams.get('dateFrom') || '' : '';
    const dateTo = isApproved ? url.searchParams.get('dateTo') || '' : '';

    const rows = await sql`
      SELECT s.id, s.headline_en,
             CASE WHEN ${isApproved} THEN s.headline_bn ELSE NULL END AS headline_bn,
             s.primary_genre, s.secondary_genres, s.geography, s.state_name, s.edition_slot,
             s.is_breaking,
             CASE WHEN ${isApproved} THEN s.summary_en ELSE jsonb_build_object('brief', s.summary_en->>'brief', 'standard', s.summary_en->>'standard', 'what_happened', s.summary_en->>'what_happened', 'important_details', s.summary_en->>'important_details') END AS summary_en,
             CASE WHEN ${isApproved} THEN s.summary_bn ELSE NULL END AS summary_bn,
             s.status, s.published_at, s.updated_at, s.expires_at,
             COALESCE(
               json_agg(
                 json_build_object('id', r.id, 'source_name', r.source_name, 'article_url', r.article_url, 'hindi_original_headline', r.hindi_original_headline)
               ) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      WHERE s.status = 'published' AND s.expires_at > NOW()
        AND (${edition === ''} OR s.edition_slot = ${edition})
        AND (${geography === ''} OR s.geography = ${geography})
        AND (${genre === ''} OR s.primary_genre = ${genre} OR ${genre} = ANY(s.secondary_genres))
        AND (${dateFrom === ''} OR s.published_at >= ${dateFrom || '1970-01-01'}::timestamptz)
        AND (${dateTo === ''} OR s.published_at <= (${dateTo || '2999-01-01'}::date + INTERVAL '1 day'))
      GROUP BY s.id
      ORDER BY s.is_breaking DESC, s.published_at DESC
      LIMIT 100
    `;

    type CfStoryRow = {
      headline_en?: string;
      headline_bn?: string | null;
      summary_en?: { brief?: string; standard?: string };
      summary_bn?: { brief?: string; standard?: string } | null;
      references?: Array<{ source_name: string }>;
    };

    let filtered = rows as CfStoryRow[];
    if (source) {
      filtered = filtered.filter((st) =>
        (st.references || []).some((ref) => ref.source_name === source),
      );
    }
    if (keyword) {
      filtered = filtered.filter((st) => {
        const hay = `${st.headline_en || ''} ${st.headline_bn || ''} ${st.summary_en?.brief || ''} ${st.summary_en?.standard || ''} ${st.summary_bn?.brief || ''}`.toLowerCase();
        return hay.includes(keyword);
      });
    }

    return json({ stories: filtered.slice(0, 60), total: filtered.length, tier: isApproved ? 'approved' : 'basic' });
  }

  const storyDetailMatch = route.match(/^stories\/([a-zA-Z0-9-]+)$/);
  if (storyDetailMatch && method === 'GET') {
    const id = storyDetailMatch[1];
    const rows = await sql`
      SELECT s.id, s.headline_en,
             CASE WHEN ${isApproved} THEN s.headline_bn ELSE NULL END AS headline_bn,
             s.primary_genre, s.secondary_genres, s.geography, s.state_name, s.edition_slot,
             s.is_breaking,
             CASE WHEN ${Boolean(currentUser)} THEN (CASE WHEN ${isApproved} THEN s.summary_en ELSE jsonb_build_object('brief', s.summary_en->>'brief', 'standard', s.summary_en->>'standard') END) ELSE jsonb_build_object('brief', LEFT(s.summary_en->>'brief', 220), 'standard', LEFT(s.summary_en->>'brief', 220)) END AS summary_en,
             CASE WHEN ${isApproved} THEN s.summary_bn ELSE NULL END AS summary_bn,
             s.status, s.published_at, s.updated_at, s.expires_at,
             CASE WHEN ${Boolean(currentUser)} THEN COALESCE(
               json_agg(json_build_object('id', r.id, 'source_name', r.source_name, 'article_url', r.article_url, 'hindi_original_headline', r.hindi_original_headline)) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) ELSE '[]'::json END AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      WHERE s.id = ${id}::uuid AND s.status = 'published'
      GROUP BY s.id LIMIT 1
    `;
    if (!rows.length) return json({ error: 'Story not found' }, 404);
    return json({ story: rows[0], access: !currentUser ? 'public_preview' : isApproved ? 'approved' : 'basic' });
  }

  const relatedMatch = route.match(/^stories\/([a-zA-Z0-9-]+)\/related$/);
  if (relatedMatch && method === 'GET') {
    if (!currentUser) return json({ error: 'Unauthorized' }, 401);
    const id = relatedMatch[1];
    const rows = await sql`
      WITH target AS (
        SELECT primary_genre, geography FROM stories WHERE id = ${id}::uuid LIMIT 1
      )
      SELECT s.id, s.headline_en,
             CASE WHEN ${isApproved} THEN s.headline_bn ELSE NULL END AS headline_bn,
             s.primary_genre, s.secondary_genres, s.geography, s.state_name, s.edition_slot,
             s.is_breaking, s.published_at, s.updated_at, s.expires_at, s.status,
             CASE WHEN ${isApproved} THEN s.summary_en ELSE jsonb_build_object('brief', s.summary_en->>'brief', 'standard', s.summary_en->>'standard', 'what_happened', s.summary_en->>'what_happened', 'important_details', s.summary_en->>'important_details') END AS summary_en,
             CASE WHEN ${isApproved} THEN s.summary_bn ELSE NULL END AS summary_bn,
             COALESCE(
               json_agg(
                 json_build_object('id', r.id, 'source_name', r.source_name, 'article_url', r.article_url, 'hindi_original_headline', r.hindi_original_headline)
               ) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      LEFT JOIN target t ON TRUE
      WHERE s.id <> ${id}::uuid AND s.status = 'published' AND s.expires_at > NOW()
      GROUP BY s.id, t.primary_genre, t.geography
      ORDER BY (CASE WHEN s.primary_genre = t.primary_genre THEN 0 ELSE 1 END),
               (CASE WHEN s.geography = t.geography THEN 0 ELSE 1 END),
               s.published_at DESC
      LIMIT 4
    `;
    return json({ stories: rows });
  }

  // ---------- USER PREFERENCES & ISSUES ----------
  if (route === 'user/preferences' && method === 'PUT') {
    if (!isApproved || !currentUser) return json({ error: 'Approval required.' }, 403);
    const body = (await request.json()) as Record<string, unknown>;
    await sql`
      INSERT INTO user_preferences (user_email, preferred_state, preferred_language, default_summary_length, category_length_overrides, genre_priorities, excluded_sources, updated_at)
      VALUES (
        ${currentUser.email},
        ${String(body.preferred_state || 'West Bengal')},
        ${String(body.preferred_language || 'bilingual')},
        ${String(body.default_summary_length || 'standard')},
        ${JSON.stringify(body.category_length_overrides || {})}::jsonb,
        ${JSON.stringify(body.genre_priorities || {})}::jsonb,
        ${(body.excluded_sources as string[]) || []},
        NOW()
      )
      ON CONFLICT (user_email) DO UPDATE SET
        preferred_state = EXCLUDED.preferred_state,
        preferred_language = EXCLUDED.preferred_language,
        default_summary_length = EXCLUDED.default_summary_length,
        category_length_overrides = EXCLUDED.category_length_overrides,
        genre_priorities = EXCLUDED.genre_priorities,
        excluded_sources = EXCLUDED.excluded_sources,
        updated_at = NOW()
    `;
    await sql`UPDATE users SET onboarding_completed = TRUE WHERE email = ${currentUser.email}`;
    const updated = await sql`SELECT * FROM user_preferences WHERE user_email = ${currentUser.email} LIMIT 1`;
    return json({ preferences: updated[0] });
  }

  if (route === 'user/onboarding/complete' && method === 'POST') {
    if (!currentUser) return json({ error: 'Unauthorized' }, 401);
    await sql`UPDATE users SET onboarding_completed = TRUE WHERE email = ${currentUser.email}`;
    return json({ ok: true });
  }

  if (route === 'issues' && method === 'POST') {
    if (!isApproved || !currentUser) return json({ error: 'Approval required.' }, 403);
    const body = (await request.json()) as { story_id?: string; issue_type?: string; description?: string };
    const rows = await sql`
      INSERT INTO issue_reports (story_id, user_email, issue_type, description, status)
      VALUES (${body.story_id}::uuid, ${currentUser.email}, ${body.issue_type}, ${body.description}, 'Pending')
      RETURNING *
    `;
    return json({ issue: rows[0] }, 201);
  }

  // ---------- ADMIN RBAC ROUTES ----------
  if (route === 'admin/overview' && method === 'GET') {
    if (!hasRole(currentUser, ['user_management_admin', 'news_sources_admin', 'categories_admin', 'monitoring_admin', 'reports_admin'])) {
      return json({ error: 'Forbidden' }, 403);
    }
    const [users, stories, sources, issues, health] = await Promise.all([
      sql`SELECT account_status FROM users`,
      sql`SELECT status FROM stories WHERE expires_at > NOW()`,
      sql`SELECT is_active FROM sources`,
      sql`SELECT status FROM issue_reports`,
      sql`SELECT * FROM system_health ORDER BY service_name ASC`,
    ]);
    return json({
      stats: {
        totalUsers: users.length,
        pendingUsers: users.filter((u) => (u as { account_status: string }).account_status === 'pending').length,
        approvedUsers: users.filter((u) => (u as { account_status: string }).account_status === 'approved').length,
        publishedStories: stories.filter((s) => (s as { status: string }).status === 'published').length,
        flaggedStories: stories.filter((s) => (s as { status: string }).status !== 'published').length,
        activeSources: sources.filter((s) => (s as { is_active: boolean }).is_active).length,
        totalSources: sources.length,
        openIssues: issues.filter((i) => (i as { status: string }).status !== 'Resolved').length,
      },
      health,
      databaseMode: 'neon',
    });
  }

  if (route === 'admin/users' && method === 'GET') {
    if (!hasRole(currentUser, ['user_management_admin'])) return json({ error: 'Forbidden' }, 403);
    const users = await sql`SELECT id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at FROM users ORDER BY created_at DESC`;
    return json({ users });
  }

  const userPatchMatch = route.match(/^admin\/users\/(.+)$/);
  if (userPatchMatch && method === 'PATCH') {
    if (!hasRole(currentUser, ['user_management_admin'])) return json({ error: 'Forbidden' }, 403);
    const targetEmail = decodeURIComponent(userPatchMatch[1]).toLowerCase();
    const body = (await request.json()) as { account_status?: string; roles?: string[] };
    const rows = await sql`
      UPDATE users
      SET account_status = COALESCE(${body.account_status || null}, account_status),
          roles = CASE WHEN ${Boolean(body.roles && currentUser?.is_super_admin)} THEN ${body.roles || ['reader']} ELSE roles END,
          approved_by = ${currentUser!.email},
          approved_at = NOW()
      WHERE email = ${targetEmail} AND is_super_admin = FALSE
      RETURNING *
    `;
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'USER_ACCESS_UPDATED', 'users', ${targetEmail}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ user: rows[0] });
  }

  if (route === 'admin/sources' && method === 'GET') {
    if (!hasRole(currentUser, ['news_sources_admin', 'monitoring_admin'])) return json({ error: 'Forbidden' }, 403);
    const sources = await sql`
      SELECT s.*,
             COALESCE(c.stories_7d, 0)::int AS stories_7d,
             COALESCE(c.total_stories, 0)::int AS total_stories
      FROM sources s
      LEFT JOIN (
        SELECT LOWER(sr.source_name) AS src_key,
               COUNT(DISTINCT CASE WHEN st.published_at >= NOW() - INTERVAL '7 days' THEN sr.story_id END) AS stories_7d,
               COUNT(DISTINCT sr.story_id) AS total_stories
        FROM story_references sr
        JOIN stories st ON st.id = sr.story_id AND st.status = 'published'
        GROUP BY LOWER(sr.source_name)
      ) c ON c.src_key = LOWER(s.name)
      ORDER BY s.is_active DESC, s.name ASC
    `;
    return json({ sources });
  }

  if (route === 'admin/sources' && method === 'POST') {
    if (!hasRole(currentUser, ['news_sources_admin'])) return json({ error: 'Forbidden' }, 403);
    const body = (await request.json()) as {
      name?: string;
      language?: string;
      default_geography?: string;
      direct_rss_urls?: string[];
      discovery_rss_urls?: string[];
      legal_status?: string;
      clearance_notes?: string;
      legal_notes?: string;
      is_active?: boolean;
    };
    const name = (body.name || '').trim();
    if (!name) return json({ error: 'Source name is required.' }, 400);
    const id = `src-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    const notes = body.clearance_notes ?? body.legal_notes ?? '';
    const rows = await sql`
      INSERT INTO sources (id, name, language, default_geography, direct_rss_urls, discovery_rss_urls, direct_rss_status, legal_status, clearance_notes, is_active)
      VALUES (
        ${id},
        ${name},
        ${body.language || 'en'},
        ${body.default_geography || 'National'},
        ${body.direct_rss_urls || []},
        ${body.discovery_rss_urls || []},
        'pending_check',
        ${body.legal_status || 'pending_review'},
        ${notes},
        ${Boolean(body.is_active)}
      )
      RETURNING *
    `;
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'SOURCE_CREATED', 'sources', ${id}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ source: rows[0] }, 201);
  }

  const sourcePatchMatch = route.match(/^admin\/sources\/([^/]+)$/);
  if (sourcePatchMatch && method === 'PATCH') {
    if (!hasRole(currentUser, ['news_sources_admin'])) return json({ error: 'Forbidden' }, 403);
    const id = decodeURIComponent(sourcePatchMatch[1]);
    const body = (await request.json()) as {
      is_active?: boolean;
      legal_status?: string;
      clearance_notes?: string;
      legal_notes?: string;
      direct_rss_urls?: string[];
    };
    const notes = body.clearance_notes ?? body.legal_notes ?? null;
    const rows = await sql`
      UPDATE sources
      SET is_active = COALESCE(${typeof body.is_active === 'boolean' ? body.is_active : null}, is_active),
          legal_status = COALESCE(${body.legal_status || null}, legal_status),
          clearance_notes = COALESCE(${notes}, clearance_notes),
          direct_rss_urls = COALESCE(${body.direct_rss_urls ?? null}, direct_rss_urls)
      WHERE id = ${id}
      RETURNING *
    `;
    if (!rows.length) return json({ error: 'Source not found' }, 404);
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'SOURCE_UPDATED', 'sources', ${id}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ source: rows[0] });
  }

  if (route === 'admin/stories/moderation' && method === 'GET') {
    if (!hasRole(currentUser, ['news_sources_admin', 'monitoring_admin', 'reports_admin'])) {
      return json({ error: 'Forbidden' }, 403);
    }
    const rows = await sql`
      SELECT s.id, s.headline_en, s.headline_bn, s.primary_genre, s.secondary_genres,
             s.geography, s.state_name, s.edition_slot, s.is_breaking,
             s.summary_en, s.summary_bn, s.status, s.withheld_reason,
             s.published_at, s.updated_at, s.expires_at,
             COALESCE(
               json_agg(
                 json_build_object('id', r.id, 'source_name', r.source_name, 'article_url', r.article_url, 'hindi_original_headline', r.hindi_original_headline)
               ) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      WHERE s.expires_at > NOW()
      GROUP BY s.id
      ORDER BY (CASE WHEN s.status <> 'published' THEN 0 ELSE 1 END), s.published_at DESC
      LIMIT 40
    `;
    return json({ stories: rows });
  }

  const modPatchMatch = route.match(/^admin\/stories\/([a-zA-Z0-9-]+)\/moderation$/);
  if (modPatchMatch && method === 'PATCH') {
    if (!hasRole(currentUser, ['news_sources_admin', 'monitoring_admin', 'reports_admin'])) {
      return json({ error: 'Forbidden' }, 403);
    }
    const id = modPatchMatch[1];
    const body = (await request.json()) as { status?: string; withheld_reason?: string | null };
    const rows = await sql`
      UPDATE stories
      SET status = COALESCE(${body.status || null}, status),
          withheld_reason = ${body.withheld_reason ?? null},
          updated_at = NOW()
      WHERE id = ${id}::uuid
      RETURNING *
    `;
    if (!rows.length) return json({ error: 'Story not found' }, 404);
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'STORY_MODERATED', 'stories', ${id}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ story: rows[0] });
  }

  if (route === 'admin/ingest-live' && method === 'POST') {
    if (!hasRole(currentUser, ['news_sources_admin', 'monitoring_admin'])) {
      return json({ error: 'Forbidden' }, 403);
    }
    if (env.GITHUB_DISPATCH_TOKEN) {
      const repo = (env.GITHUB_REPO || 'clbrsnc-python/cruxly').trim();
      const ghRes = await fetch(
        `https://api.github.com/repos/${repo}/actions/workflows/daily_editions.yml/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN.trim()}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'Cruxly-Cloudflare-Admin/1.0',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main', inputs: { edition_slot: 'live' } }),
        },
      );
      if (ghRes.ok) {
        await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'LIVE_RSS_DISPATCHED', 'stories', 'github_actions', '{"workflow":"daily_editions.yml"}'::jsonb, 'success')`;
        return json({
          ingested: 0,
          flagged: 0,
          errors: [],
          message: 'GitHub Actions bilingual ingestion started! Fresh stories will appear in Cruxly within 2–3 minutes.',
        });
      }
      const errTxt = await ghRes.text();
      return json({ error: `GitHub Actions dispatch failed (${ghRes.status}): ${errTxt.slice(0, 160)}` }, 502);
    }
    return json({
      ingested: 0,
      flagged: 0,
      errors: [],
      message:
        'Scheduled RSS editions run automatically via GitHub Actions at 06:00 AM & 06:00 PM IST. To trigger an instant sync right now, click Run workflow in GitHub Actions (or add GITHUB_DISPATCH_TOKEN in Cloudflare Pages Secrets to trigger it directly from this button).',
    });
  }

  if (route === 'admin/genres' && method === 'GET') {
    if (!hasRole(currentUser, ['categories_admin'])) return json({ error: 'Forbidden' }, 403);
    const genres = await sql`SELECT id, name_en, name_bn, is_active FROM genres ORDER BY id ASC`;
    return json({ genres });
  }

  if (route === 'admin/genres' && method === 'POST') {
    if (!hasRole(currentUser, ['categories_admin'])) return json({ error: 'Forbidden' }, 403);
    const body = (await request.json()) as { name_en?: string; name_bn?: string };
    const nameEn = (body.name_en || '').trim();
    const nameBn = (body.name_bn || '').trim();
    if (!nameEn || !nameBn) return json({ error: 'Both English and Bengali genre names are required.' }, 400);
    const rows = await sql`INSERT INTO genres (name_en, name_bn, is_active) VALUES (${nameEn}, ${nameBn}, TRUE) RETURNING *`;
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'GENRE_CREATED', 'genres', ${String((rows[0] as { id: number }).id)}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ genre: rows[0] }, 201);
  }

  const genreIdMatch = route.match(/^admin\/genres\/(\d+)$/);
  if (genreIdMatch && method === 'PATCH') {
    if (!hasRole(currentUser, ['categories_admin'])) return json({ error: 'Forbidden' }, 403);
    const id = Number(genreIdMatch[1]);
    const body = (await request.json()) as { name_en?: string; name_bn?: string; is_active?: boolean };
    const rows = await sql`
      UPDATE genres
      SET name_en = COALESCE(${body.name_en || null}, name_en),
          name_bn = COALESCE(${body.name_bn || null}, name_bn),
          is_active = COALESCE(${typeof body.is_active === 'boolean' ? body.is_active : null}, is_active)
      WHERE id = ${id}
      RETURNING *
    `;
    if (!rows.length) return json({ error: 'Genre not found' }, 404);
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'GENRE_UPDATED', 'genres', ${String(id)}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ genre: rows[0] });
  }

  if (genreIdMatch && method === 'DELETE') {
    if (!hasRole(currentUser, ['categories_admin'])) return json({ error: 'Forbidden' }, 403);
    const id = Number(genreIdMatch[1]);
    const body = (await request.json().catch(() => ({}))) as { reassign_to?: string };
    const existing = await sql`SELECT name_en FROM genres WHERE id = ${id} LIMIT 1`;
    if (!existing.length) return json({ error: 'Genre not found' }, 404);
    const oldName = (existing[0] as { name_en: string }).name_en;
    const targetName = (body.reassign_to || 'Society & Civic Issues').trim();
    await sql`UPDATE stories SET primary_genre = ${targetName} WHERE primary_genre = ${oldName}`;
    await sql`DELETE FROM genres WHERE id = ${id}`;
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'GENRE_DELETED', 'genres', ${String(id)}, ${JSON.stringify({ oldName, reassign_to: targetName })}::jsonb, 'success')`;
    return json({ ok: true });
  }

  if (route === 'admin/issues' && method === 'GET') {
    if (!hasRole(currentUser, ['reports_admin'])) return json({ error: 'Forbidden' }, 403);
    const issues = await sql`SELECT * FROM issue_reports ORDER BY created_at DESC`;
    return json({ issues });
  }

  const issuePatchMatch = route.match(/^admin\/issues\/([a-zA-Z0-9-]+)$/);
  if (issuePatchMatch && method === 'PATCH') {
    if (!hasRole(currentUser, ['reports_admin'])) return json({ error: 'Forbidden' }, 403);
    const id = issuePatchMatch[1];
    const body = (await request.json()) as { status?: string; admin_remarks?: string };
    const rows = await sql`
      UPDATE issue_reports
      SET status = COALESCE(${body.status || null}, status),
          admin_remarks = COALESCE(${body.admin_remarks ?? null}, admin_remarks),
          resolved_by = CASE WHEN ${body.status === 'Resolved'} THEN ${currentUser!.email} ELSE resolved_by END,
          resolved_at = CASE WHEN ${body.status === 'Resolved'} THEN NOW() ELSE resolved_at END
      WHERE id = ${id}::uuid
      RETURNING *
    `;
    if (!rows.length) return json({ error: 'Issue not found' }, 404);
    await sql`INSERT INTO audit_logs (actor_email, action, target_table, target_id, after_state, outcome) VALUES (${currentUser!.email}, 'ISSUE_UPDATED', 'issue_reports', ${id}, ${JSON.stringify(body)}::jsonb, 'success')`;
    return json({ issue: rows[0] });
  }

  if (route === 'admin/audit-logs' && method === 'GET') {
    if (!hasRole(currentUser, ['monitoring_admin'])) return json({ error: 'Forbidden' }, 403);
    const logs = await sql`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 120`;
    return json({ logs });
  }

  return json({ error: 'API route not found' }, 404);
}
