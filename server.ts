import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createGenre,
  createIssueReport,
  createSource,
  deleteGenreAndReassign,
  getLatestStoryMarker,
  getPreferences,
  getStoryById,
  getSuperAdminEmail,
  getSystemHealth,
  getUserByEmail,
  isNeonConfigured,
  listAuditLogs,
  listGenres,
  listIssueReports,
  listSources,
  listStories,
  listUsers,
  markOnboardingCompleted,
  savePreferences,
  updateGenre,
  updateIssueReport,
  updateSource,
  updateStoryModeration,
  updateUserAccess,
  upsertGoogleUser,
  getRelatedStories,
} from './server/db.js';
import { runLiveRssIngestion } from './server/liveIngest.js';
import {
  clearCrossSiteCookie,
  getAppUrl,
  getOAuthCallbackUrl,
  isGoogleOAuthConfigured,
  isTrustedOrigin,
  renderOAuthCallbackHtml,
  sanitizeReturnTo,
  setCrossSiteCookie,
  signPayload,
  verifySignedPayload,
} from './server/oauthHelpers.js';
import type { AdminRole, CruxlyUser, EditionSlot, Geography, IssueType, StoryRecord } from './src/types/cruxly.js';

interface AuthedRequest extends Request {
  cruxlyUser?: CruxlyUser | null;
}

const SESSION_COOKIE = 'cruxly_session';
const OAUTH_NONCE_COOKIE = 'cruxly_oauth_nonce';

function hasAnyRole(user: CruxlyUser | null | undefined, allowed: AdminRole[]): boolean {
  if (!user) return false;
  if (user.is_super_admin || user.roles.includes('super_admin')) return true;
  return allowed.some((r) => user.roles.includes(r));
}

function shapeStoryForTier(story: StoryRecord, user: CruxlyUser | null | undefined, mode: 'public' | 'portal'): StoryRecord {
  if (mode === 'public' || !user) {
    const rawBrief = story.summary_en?.brief || story.summary_en?.standard || '';
    const abridged = rawBrief.length > 220 ? `${rawBrief.slice(0, 217).trim()}...` : rawBrief;
    return {
      ...story,
      headline_bn: null,
      summary_bn: null,
      summary_en: {
        brief: abridged,
        standard: abridged,
      },
      references: [],
    };
  }

  // Basic Tier: Google signed-in, awaiting admin approval -> English basic view only
  if (user.account_status !== 'approved' && !user.is_super_admin) {
    return {
      ...story,
      headline_bn: null,
      summary_bn: null,
      summary_en: {
        brief: story.summary_en.brief,
        standard: story.summary_en.standard,
        what_happened: story.summary_en.what_happened,
        important_details: story.summary_en.important_details,
        sources: story.summary_en.sources,
      },
    };
  }

  // Full Approved Tier
  return story;
}

async function hydrateSessionUser(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const cookieToken = req.cookies?.[SESSION_COOKIE] as string | undefined;
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = cookieToken || bearerToken;
    const payload = verifySignedPayload<{ email: string }>(token);
    if (payload?.email) {
      req.cruxlyUser = await getUserByEmail(payload.email);
    } else {
      req.cruxlyUser = null;
    }
  } catch {
    req.cruxlyUser = null;
  }
  next();
}

function requireCsrfOrigin(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) && !isTrustedOrigin(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  next();
}

function requireSignedIn(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.cruxlyUser) {
    res.status(401).json({ error: 'Please sign in with Google to continue.' });
    return;
  }
  next();
}

function requireApproved(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.cruxlyUser) {
    res.status(401).json({ error: 'Please sign in with Google to continue.' });
    return;
  }
  if (req.cruxlyUser.account_status !== 'approved' && !req.cruxlyUser.is_super_admin) {
    res.status(403).json({
      error: 'Admin approval is required for bilingual reports, 90-day archive, and personalisation.',
      code: 'APPROVAL_REQUIRED',
    });
    return;
  }
  next();
}

function requireRoles(roles: AdminRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.cruxlyUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasAnyRole(req.cruxlyUser, roles)) {
      res.status(403).json({ error: 'Insufficient administrative permissions.' });
      return;
    }
    next();
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(hydrateSessionUser);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: isNeonConfigured() ? 'neon' : 'local_preview' });
  });

  // ---------------- AUTH & OAUTH ROUTES ----------------

  app.get('/api/auth/session', async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const user = req.cruxlyUser || null;
      const preferences = user ? await getPreferences(user.email) : null;
      res.json({
        authenticated: Boolean(user),
        oauthConfigured: isGoogleOAuthConfigured(),
        databaseMode: isNeonConfigured() ? 'neon' : 'local_preview',
        callbackUrl: getOAuthCallbackUrl(req),
        user,
        preferences,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/url', (req: Request, res: Response) => {
    const callbackUrl = getOAuthCallbackUrl(req);
    if (!isGoogleOAuthConfigured()) {
      res.status(503).json({
        error: 'Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are not configured yet.',
        oauthConfigured: false,
        callbackUrl,
      });
      return;
    }

    const nonce = crypto.randomBytes(24).toString('base64url');
    const returnTo = sanitizeReturnTo(req.query.returnTo);
    const signedState = signPayload({ nonce, returnTo }, 600);

    setCrossSiteCookie(res, OAUTH_NONCE_COOKIE, nonce, 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: signedState,
      prompt: 'select_account',
      access_type: 'online',
    });

    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      startUrl: `/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`,
      callbackUrl,
    });
  });

  // First-party top-level popup entrypoint so oauth_state_nonce cookie is never blocked by Incognito 3P cookie shields
  app.get('/api/auth/google/start', (req: Request, res: Response) => {
    const callbackUrl = getOAuthCallbackUrl(req);
    const returnTo = sanitizeReturnTo(req.query.returnTo);
    if (!isGoogleOAuthConfigured()) {
      res
        .status(200)
        .send(
          renderOAuthCallbackHtml({
            ok: false,
            returnTo,
            error: 'Google OAuth credentials are not configured yet.',
          }),
        );
      return;
    }

    const nonce = crypto.randomBytes(24).toString('base64url');
    const signedState = signPayload({ nonce, returnTo }, 600);
    setCrossSiteCookie(res, OAUTH_NONCE_COOKIE, nonce, 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      redirect_uri: callbackUrl,
      response_type: 'code',
      scope: 'openid email profile',
      state: signedState,
      prompt: 'select_account',
      access_type: 'online',
    });

    res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  });

  const handleOAuthCallback = async (req: Request, res: Response): Promise<void> => {
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';

    const cookieNonce = req.cookies?.[OAUTH_NONCE_COOKIE] as string | undefined;
    clearCrossSiteCookie(res, OAUTH_NONCE_COOKIE);

    if (errorParam) {
      res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: '/', error: `Google sign-in cancelled (${errorParam}).` }));
      return;
    }

    const parsedState = verifySignedPayload<{ nonce: string; returnTo: string }>(state);
    if (!parsedState || !cookieNonce || parsedState.nonce !== cookieNonce) {
      res.status(400).send(renderOAuthCallbackHtml({ ok: false, returnTo: '/', error: 'Invalid or expired OAuth state. Please try signing in again.' }));
      return;
    }

    if (!code || !isGoogleOAuthConfigured()) {
      res.status(400).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Missing OAuth authorization code or server configuration.' }));
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
          client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
          redirect_uri: getOAuthCallbackUrl(req),
          grant_type: 'authorization_code',
        }),
      });

      if (!tokenRes.ok) {
        const detail = await tokenRes.text();
        console.error('[Cruxly OAuth] Token exchange failed:', detail);
        res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Google token exchange failed. Verify your Authorised Redirect URI.' }));
        return;
      }

      const tokens = (await tokenRes.json()) as { access_token?: string };
      if (!tokens.access_token) {
        res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Google did not return an access token.' }));
        return;
      }

      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${tokens.access_token}` },
      });
      if (!userInfoRes.ok) {
        res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Could not read your Google profile.' }));
        return;
      }

      const profile = (await userInfoRes.json()) as { email?: string; name?: string; email_verified?: boolean };
      if (!profile.email) {
        res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Google account has no verified email address.' }));
        return;
      }

      const user = await upsertGoogleUser(profile.email, profile.name || profile.email.split('@')[0]);
      const sessionToken = signPayload({ email: user.email }, 7 * 24 * 60 * 60);
      setCrossSiteCookie(res, SESSION_COOKIE, sessionToken, 7 * 24 * 60 * 60 * 1000);

      res.status(200).send(renderOAuthCallbackHtml({ ok: true, returnTo: parsedState.returnTo, sessionToken }));
    } catch (err) {
      console.error('[Cruxly OAuth] Callback error:', err);
      res.status(200).send(renderOAuthCallbackHtml({ ok: false, returnTo: parsedState.returnTo, error: 'Unexpected sign-in error. Please retry.' }));
    }
  };

  app.get('/auth/callback', handleOAuthCallback);
  app.get('/auth/callback/', handleOAuthCallback);

  // Preview-only session switcher (strictly disabled once real Google OAuth is configured)
  app.post('/api/auth/preview-signin', requireCsrfOrigin, async (req: Request, res: Response) => {
    if (isGoogleOAuthConfigured()) {
      res.status(403).json({ error: 'Preview sign-in is disabled when Google OAuth is active.' });
      return;
    }
    const tier = String(req.body?.tier || 'super_admin');
    let email = getSuperAdminEmail();
    let displayName = 'Dr Joydip Chandra';

    if (tier === 'basic_pending') {
      email = 'reader.basic@gmail.com';
      displayName = 'Basic Google Reader';
    } else if (tier === 'approved_reader') {
      email = 'reader.approved@gmail.com';
      displayName = 'Approved Subscriber';
    }

    let user = await upsertGoogleUser(email, displayName);
    if (tier === 'approved_reader' && user.account_status !== 'approved') {
      const superAdmin = await upsertGoogleUser(getSuperAdminEmail(), 'Dr Joydip Chandra');
      user = await updateUserAccess(user.email, { account_status: 'approved' }, superAdmin);
    }

    const sessionToken = signPayload({ email: user.email }, 7 * 24 * 60 * 60);
    setCrossSiteCookie(res, SESSION_COOKIE, sessionToken, 7 * 24 * 60 * 60 * 1000);
    const preferences = await getPreferences(user.email);
    res.json({ user, preferences });
  });

  app.post('/api/auth/logout', requireCsrfOrigin, (_req: Request, res: Response) => {
    clearCrossSiteCookie(res, SESSION_COOKIE);
    res.json({ ok: true });
  });

  // ---------------- PUBLIC & STORY ROUTES ----------------

  app.get('/api/public/frontpage', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [{ stories, total }, genres, sources] = await Promise.all([
        listStories({ limit: 3 }),
        listGenres(),
        listSources(),
      ]);
      res.json({
        stories: stories.map((s) => shapeStoryForTier(s, null, 'public')),
        totalPublished: total,
        activeGenresCount: genres.filter((g) => g.is_active).length,
        activeSourcesCount: sources.filter((s) => s.is_active).length,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/meta', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [genres, sources] = await Promise.all([listGenres(), listSources()]);
      res.json({
        genres: genres.filter((g) => g.is_active),
        sources: sources.map((s) => ({
          id: s.id,
          name: s.name,
          language: s.language,
          default_geography: s.default_geography,
          is_active: s.is_active,
          legal_status: s.legal_status,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/stories/latest-marker', requireSignedIn, async (_req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      const marker = await getLatestStoryMarker();
      res.json(marker);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/stories', requireSignedIn, async (req: AuthedRequest, res: Response) => {
    const user = req.cruxlyUser!;
    const isApproved = user.account_status === 'approved' || user.is_super_admin;

    const edition = (req.query.edition as EditionSlot | 'all') || 'all';
    const geography = (req.query.geography as Geography | 'all') || 'all';
    const genre = typeof req.query.genre === 'string' ? req.query.genre : 'all';
    const source = typeof req.query.source === 'string' ? req.query.source : 'all';
    const keyword = typeof req.query.keyword === 'string' ? req.query.keyword : '';
    const dateFrom = isApproved && typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined;
    const dateTo = isApproved && typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined;
    const limit = Number(req.query.limit || 25);
    const offset = Number(req.query.offset || 0);

    const { stories, total } = await listStories({
      edition,
      geography,
      genre,
      source,
      keyword,
      dateFrom,
      dateTo,
      limit,
      offset,
    });

    res.json({
      stories: stories.map((s) => shapeStoryForTier(s, user, 'portal')),
      total,
      tier: isApproved ? 'approved' : 'basic',
    });
  });

  app.get('/api/stories/:id', async (req: AuthedRequest, res: Response) => {
    const story = await getStoryById(req.params.id);
    if (!story) {
      res.status(404).json({ error: 'Story not found or expired beyond the 90-day live window.' });
      return;
    }
    const isMod = hasAnyRole(req.cruxlyUser, ['super_admin', 'monitoring_admin', 'reports_admin']);
    if (story.status !== 'published' && !isMod) {
      res.status(404).json({ error: 'This story is currently withheld pending editorial verification.' });
      return;
    }
    const user = req.cruxlyUser;
    if (!user) {
      res.json({
        story: shapeStoryForTier(story, null, 'public'),
        access: 'public_preview',
      });
      return;
    }
    res.json({
      story: shapeStoryForTier(story, user, 'portal'),
      access: user.account_status === 'approved' || user.is_super_admin ? 'approved' : 'basic',
    });
  });

  app.get('/api/stories/:id/related', requireSignedIn, async (req: AuthedRequest, res: Response) => {
    const related = await getRelatedStories(req.params.id, 4);
    res.json({
      stories: related.map((s) => shapeStoryForTier(s, req.cruxlyUser, 'portal')),
    });
  });

  // ---------------- USER PREFERENCES & ISSUES ----------------

  app.get('/api/user/preferences', requireSignedIn, async (req: AuthedRequest, res: Response) => {
    const prefs = await getPreferences(req.cruxlyUser!.email);
    res.json({ preferences: prefs });
  });

  app.put('/api/user/preferences', requireCsrfOrigin, requireApproved, async (req: AuthedRequest, res: Response) => {
    const saved = await savePreferences(req.cruxlyUser!.email, req.body || {});
    await markOnboardingCompleted(req.cruxlyUser!.email);
    res.json({ preferences: saved });
  });

  app.post('/api/user/onboarding/complete', requireCsrfOrigin, requireSignedIn, async (req: AuthedRequest, res: Response) => {
    await markOnboardingCompleted(req.cruxlyUser!.email);
    res.json({ ok: true });
  });

  app.post('/api/issues', requireCsrfOrigin, requireApproved, async (req: AuthedRequest, res: Response) => {
    const { story_id, issue_type, description } = req.body || {};
    const validTypes: IssueType[] = [
      'incorrect_facts',
      'misleading_summary',
      'inappropriate_image',
      'broken_source_links',
      'other',
    ];
    if (!story_id || !validTypes.includes(issue_type) || typeof description !== 'string' || description.trim().length < 8) {
      res.status(400).json({ error: 'Please select an issue type and describe the issue (minimum 8 characters).' });
      return;
    }
    const created = await createIssueReport({
      story_id: String(story_id),
      user_email: req.cruxlyUser!.email,
      issue_type,
      description,
    });
    res.status(201).json({ issue: created });
  });

  // ---------------- ADMIN RBAC ROUTES ----------------

  app.get('/api/admin/overview', requireRoles(['super_admin', 'user_management_admin', 'news_sources_admin', 'categories_admin', 'monitoring_admin', 'reports_admin']), async (_req: AuthedRequest, res: Response) => {
    const [users, storiesRes, sources, issues, health] = await Promise.all([
      listUsers(),
      listStories({ includeModeration: true, limit: 100 }),
      listSources(),
      listIssueReports(),
      getSystemHealth(),
    ]);
    res.json({
      stats: {
        totalUsers: users.length,
        pendingUsers: users.filter((u) => u.account_status === 'pending').length,
        approvedUsers: users.filter((u) => u.account_status === 'approved').length,
        publishedStories: storiesRes.stories.filter((s) => s.status === 'published').length,
        flaggedStories: storiesRes.stories.filter((s) => s.status === 'flagged_review' || s.status === 'withheld_sensitive').length,
        activeSources: sources.filter((s) => s.is_active).length,
        totalSources: sources.length,
        openIssues: issues.filter((i) => i.status !== 'Resolved').length,
      },
      health,
      databaseMode: isNeonConfigured() ? 'neon' : 'local_preview',
    });
  });

  app.get('/api/admin/users', requireRoles(['super_admin', 'user_management_admin']), async (_req, res) => {
    res.json({ users: await listUsers() });
  });

  app.patch('/api/admin/users/:email', requireCsrfOrigin, requireRoles(['super_admin', 'user_management_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await updateUserAccess(
        decodeURIComponent(req.params.email),
        {
          account_status: req.body?.account_status,
          roles: req.body?.roles,
        },
        req.cruxlyUser!,
      );
      res.json({ user: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update user.' });
    }
  });

  app.get('/api/admin/sources', requireRoles(['super_admin', 'news_sources_admin', 'monitoring_admin']), async (_req, res) => {
    res.json({ sources: await listSources() });
  });

  app.post('/api/admin/sources', requireCsrfOrigin, requireRoles(['super_admin', 'news_sources_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const created = await createSource(req.body, req.cruxlyUser!.email);
      res.status(201).json({ source: created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create source.' });
    }
  });

  app.patch('/api/admin/sources/:id', requireCsrfOrigin, requireRoles(['super_admin', 'news_sources_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await updateSource(req.params.id, req.body || {}, req.cruxlyUser!.email);
      res.json({ source: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update source.' });
    }
  });

  app.get('/api/admin/genres', requireRoles(['super_admin', 'categories_admin']), async (_req, res) => {
    res.json({ genres: await listGenres() });
  });

  app.post('/api/admin/genres', requireCsrfOrigin, requireRoles(['super_admin', 'categories_admin']), async (req: AuthedRequest, res: Response) => {
    const { name_en, name_bn } = req.body || {};
    if (!name_en || !name_bn) {
      res.status(400).json({ error: 'Both English and Bengali genre names are required.' });
      return;
    }
    const created = await createGenre(String(name_en), String(name_bn), req.cruxlyUser!.email);
    res.status(201).json({ genre: created });
  });

  app.patch('/api/admin/genres/:id', requireCsrfOrigin, requireRoles(['super_admin', 'categories_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await updateGenre(Number(req.params.id), req.body || {}, req.cruxlyUser!.email);
      res.json({ genre: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update genre.' });
    }
  });

  app.delete('/api/admin/genres/:id', requireCsrfOrigin, requireRoles(['super_admin', 'categories_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const reassignTo = String(req.body?.reassign_to || req.query.reassign_to || '');
      if (!reassignTo) {
        res.status(400).json({ error: 'A replacement genre (reassign_to) is required before deletion.' });
        return;
      }
      await deleteGenreAndReassign(Number(req.params.id), reassignTo, req.cruxlyUser!.email);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to delete genre.' });
    }
  });

  app.get('/api/admin/stories/moderation', requireRoles(['super_admin', 'monitoring_admin', 'reports_admin']), async (_req, res) => {
    const { stories } = await listStories({ includeModeration: true, limit: 100 });
    res.json({ stories });
  });

  app.patch('/api/admin/stories/:id/moderation', requireCsrfOrigin, requireRoles(['super_admin', 'monitoring_admin', 'reports_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await updateStoryModeration(
        req.params.id,
        req.body?.status,
        req.body?.withheld_reason ?? null,
        req.cruxlyUser!.email,
      );
      res.json({ story: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to moderate story.' });
    }
  });

  app.post('/api/admin/ingest-live', requireCsrfOrigin, requireRoles(['super_admin', 'news_sources_admin', 'monitoring_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const maxStories = Math.min(Math.max(Number(req.body?.maxStories || 6), 1), 15);
      const result = await runLiveRssIngestion(maxStories);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Live ingestion failed.' });
    }
  });

  app.get('/api/admin/issues', requireRoles(['super_admin', 'reports_admin']), async (_req, res) => {
    res.json({ issues: await listIssueReports() });
  });

  app.patch('/api/admin/issues/:id', requireCsrfOrigin, requireRoles(['super_admin', 'reports_admin']), async (req: AuthedRequest, res: Response) => {
    try {
      const updated = await updateIssueReport(
        req.params.id,
        req.body?.status,
        String(req.body?.admin_remarks || ''),
        req.cruxlyUser!.email,
      );
      res.json({ issue: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update issue.' });
    }
  });

  app.get('/api/admin/audit-logs', requireRoles(['super_admin', 'monitoring_admin']), async (_req, res) => {
    res.json({ logs: await listAuditLogs(120) });
  });

  // ---------------- VITE / STATIC SPA + WHATSAPP OG /story/:id ----------------

  let vite: Awaited<ReturnType<typeof createViteServer>> | null = null;
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { index: false }));
  }

  // Dynamic OpenGraph injection for /story/:id WhatsApp share previews (excludes publisher links per DPR)
  app.get('/story/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const templatePath = isProd ? path.join(distDir, 'index.html') : path.resolve(process.cwd(), 'index.html');
      let html = fs.readFileSync(templatePath, 'utf8');
      const story = await getStoryById(req.params.id);

      if (story && story.status === 'published') {
        const safeHeadline = story.headline_en.replace(/"/g, '&quot;');
        const safeBrief = (story.summary_en?.brief || '').slice(0, 160).replace(/"/g, '&quot;');
        const safeDesc = safeBrief
          ? `Read deeper. Faster. — ${safeHeadline}: ${safeBrief}`
          : `Read deeper. Faster. — ${safeHeadline}`;
        const origin = getAppUrl(req);
        const shareUrl = `${origin}/story/${story.id}`;
        html = html
          .replace('<title>Cruxly — Read deeper. Faster.</title>', `<title>${safeHeadline} — Cruxly</title>`)
          .replace(
            '<meta property="og:title" content="Cruxly" />',
            '<meta property="og:title" content="Cruxly — Read deeper. Faster." />',
          )
          .replace(
            '<meta property="og:description" content="Read deeper. Faster." />',
            `<meta property="og:description" content="${safeDesc}" />\n    <meta property="og:url" content="${shareUrl}" />`,
          )
          .replace(
            '<meta property="og:image" content="https://cruxly.pages.dev/assets/aistudio/cruxly_logo_c586d508.jpg" />',
            `<meta property="og:image" content="${origin}/assets/aistudio/cruxly_logo_c586d508.jpg" />`,
          );
      }

      if (!isProd && vite) {
        html = await vite.transformIndexHtml(req.originalUrl, html);
      }
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    } catch (err) {
      next(err);
    }
  });

  // SPA fallback
  app.use('*', async (req: Request, res: Response, next: NextFunction) => {
    if (req.originalUrl.startsWith('/api/')) {
      res.status(404).json({ error: 'API route not found' });
      return;
    }
    try {
      const templatePath = isProd ? path.join(distDir, 'index.html') : path.resolve(process.cwd(), 'index.html');
      let html = fs.readFileSync(templatePath, 'utf8');
      if (!isProd && vite) {
        html = await vite.transformIndexHtml(req.originalUrl, html);
      }
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    } catch (err) {
      next(err);
    }
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Cruxly API Error]', err);
    if (!res.headersSent) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Internal server error' });
    }
  });

  process.on('unhandledRejection', (reason) => {
    console.error('[Cruxly Unhandled Rejection]', reason);
  });

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`[Cruxly] Server listening on http://0.0.0.0:${port}`);

    // Defer optional cold-boot RSS sync until after port 3000 is ready
    setTimeout(() => {
      void (async () => {
        try {
          const marker = await getLatestStoryMarker();
          if (marker.count === 0 && (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY)) {
            console.log('[Cruxly] Empty newsroom detected — running initial live official RSS + Groq/Gemini ingestion...');
            const result = await runLiveRssIngestion(8);
            console.log(`[Cruxly] Initial live sync complete: ${result.ingested} published, ${result.flagged} flagged.`);
          }
        } catch (err) {
          console.error('[Cruxly] Initial live RSS sync skipped:', err instanceof Error ? err.message : err);
        }
      })();
    }, 8000);
  });
}

startServer().catch((err) => {
  console.error('[Cruxly] Fatal server startup error:', err);
  process.exit(1);
});
