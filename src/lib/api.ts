import type {
  AuthSessionPayload,
  AuditLogRecord,
  CruxlyUser,
  GenreRecord,
  HealthCheckRecord,
  IssueReportRecord,
  IssueType,
  SourceRecord,
  StoryRecord,
  UserPreferences,
} from '../types/cruxly';

const SESSION_TOKEN_KEY = 'cruxly_session_token_fallback';

export function setFallbackSessionToken(token: string | null): void {
  try {
    if (token) window.sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    else window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage restriction
  }
}

function getFallbackSessionToken(): string | null {
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const fallbackToken = getFallbackSessionToken();
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(fallbackToken ? { Authorization: `Bearer ${fallbackToken}` } : {}),
      ...(init.headers || {}),
    },
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getSession: () => requestJson<AuthSessionPayload>('/api/auth/session'),
  getOAuthUrl: (returnTo = '/') =>
    requestJson<{ url: string; startUrl?: string; callbackUrl: string }>(
      `/api/auth/url?returnTo=${encodeURIComponent(returnTo)}`,
    ),
  previewSignIn: (tier: 'super_admin' | 'approved_reader' | 'basic_pending') =>
    requestJson<{ user: CruxlyUser; preferences: UserPreferences }>('/api/auth/preview-signin', {
      method: 'POST',
      body: JSON.stringify({ tier }),
    }),
  logout: () => requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getPublicFrontpage: () =>
    requestJson<{
      stories: StoryRecord[];
      totalPublished: number;
      activeGenresCount: number;
      activeSourcesCount: number;
    }>('/api/public/frontpage'),

  getMeta: () =>
    requestJson<{
      genres: GenreRecord[];
      sources: Array<{
        id: string;
        name: string;
        language: 'en' | 'bn' | 'hi';
        default_geography: string;
        is_active: boolean;
        legal_status: string;
      }>;
    }>('/api/meta'),

  listStories: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '' && v !== 'all') qs.set(k, String(v));
    }
    return requestJson<{ stories: StoryRecord[]; total: number; tier: 'approved' | 'basic' }>(
      `/api/stories?${qs.toString()}`,
    );
  },

  getLatestMarker: () =>
    requestJson<{ latestId: string | null; latestPublishedAt: string | null; count: number }>(
      '/api/stories/latest-marker',
    ),

  getStory: (id: string) =>
    requestJson<{ story: StoryRecord; access: 'public_preview' | 'basic' | 'approved' }>(
      `/api/stories/${encodeURIComponent(id)}`,
    ),

  getRelatedStories: (id: string) =>
    requestJson<{ stories: StoryRecord[] }>(`/api/stories/${encodeURIComponent(id)}/related`),

  savePreferences: (patch: Partial<UserPreferences>) =>
    requestJson<{ preferences: UserPreferences }>('/api/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  completeOnboarding: () =>
    requestJson<{ ok: boolean }>('/api/user/onboarding/complete', { method: 'POST' }),

  reportIssue: (payload: { story_id: string; issue_type: IssueType; description: string }) =>
    requestJson<{ issue: IssueReportRecord }>('/api/issues', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminOverview: () =>
    requestJson<{
      stats: {
        totalUsers: number;
        pendingUsers: number;
        approvedUsers: number;
        publishedStories: number;
        flaggedStories: number;
        activeSources: number;
        totalSources: number;
        openIssues: number;
      };
      health: HealthCheckRecord[];
      databaseMode: 'neon' | 'local_preview';
    }>('/api/admin/overview'),

  adminUsers: () => requestJson<{ users: CruxlyUser[] }>('/api/admin/users'),
  adminUpdateUser: (email: string, body: { account_status?: string; roles?: string[] }) =>
    requestJson<{ user: CruxlyUser }>(`/api/admin/users/${encodeURIComponent(email)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  adminSources: () => requestJson<{ sources: SourceRecord[] }>('/api/admin/sources'),
  adminUpdateSource: (id: string, body: Partial<SourceRecord>) =>
    requestJson<{ source: SourceRecord }>(`/api/admin/sources/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminCreateSource: (body: Omit<SourceRecord, 'id'>) =>
    requestJson<{ source: SourceRecord }>('/api/admin/sources', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminGenres: () => requestJson<{ genres: GenreRecord[] }>('/api/admin/genres'),
  adminCreateGenre: (name_en: string, name_bn: string) =>
    requestJson<{ genre: GenreRecord }>('/api/admin/genres', {
      method: 'POST',
      body: JSON.stringify({ name_en, name_bn }),
    }),
  adminUpdateGenre: (id: number, body: Partial<GenreRecord>) =>
    requestJson<{ genre: GenreRecord }>(`/api/admin/genres/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  adminDeleteGenre: (id: number, reassign_to: string) =>
    requestJson<{ ok: boolean }>(`/api/admin/genres/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({ reassign_to }),
    }),

  adminModerationStories: () => requestJson<{ stories: StoryRecord[] }>('/api/admin/stories/moderation'),
  adminModerateStory: (id: string, status: StoryRecord['status'], withheld_reason: string | null) =>
    requestJson<{ story: StoryRecord }>(`/api/admin/stories/${encodeURIComponent(id)}/moderation`, {
      method: 'PATCH',
      body: JSON.stringify({ status, withheld_reason }),
    }),

  adminIngestLive: (maxStories = 6) =>
    requestJson<{ ingested: number; flagged: number; errors: string[] }>('/api/admin/ingest-live', {
      method: 'POST',
      body: JSON.stringify({ maxStories }),
    }),

  adminIssues: () => requestJson<{ issues: IssueReportRecord[] }>('/api/admin/issues'),
  adminUpdateIssue: (id: string, status: IssueReportRecord['status'], admin_remarks: string) =>
    requestJson<{ issue: IssueReportRecord }>(`/api/admin/issues/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, admin_remarks }),
    }),

  adminAuditLogs: () => requestJson<{ logs: AuditLogRecord[] }>('/api/admin/audit-logs'),
};

export function formatIstDateline(date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
    .format(date)
    .toUpperCase();
}

export function formatIstTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  const datePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
  const timePart = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(parsed)
    .toUpperCase();
  return `${datePart}, ${timePart} IST`;
}

// Per DPR: WhatsApp share includes Cruxly headline, brief summary, and Cruxly /story/:id URL ONLY (NO publisher links)
export function buildWhatsAppShareUrl(story: StoryRecord, language: 'en' | 'bn' | 'bilingual'): string {
  const storyUrl = `${window.location.origin}/story/${story.id}`;
  const headline =
    language === 'bn' && story.headline_bn ? story.headline_bn : story.headline_en;
  const brief =
    language === 'bn' && story.summary_bn?.brief
      ? story.summary_bn.brief
      : story.summary_en?.brief || '';
  const text = `*${headline}*\n\n${brief}\n\nRead full report on Cruxly — Read deeper. Faster.:\n${storyUrl}`;
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
}
