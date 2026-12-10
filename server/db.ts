import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';
import type {
  AccountStatus,
  AdminRole,
  AuditLogRecord,
  CruxlyUser,
  EditionSlot,
  GenreRecord,
  Geography,
  HealthCheckRecord,
  IssueReportRecord,
  IssueType,
  LegalStatus,
  PriorityLevel,
  SourceRecord,
  StoryRecord,
  StoryReference,
  UserPreferences,
} from '../src/types/cruxly.js';

export const SEED_GENRES: GenreRecord[] = [
  { id: 1, name_en: 'Politics & Governance', name_bn: 'রাজনীতি ও শাসন', is_active: true },
  { id: 2, name_en: 'Economy & Business', name_bn: 'অর্থনীতি ও ব্যবসা', is_active: true },
  { id: 3, name_en: 'Science & Technology', name_bn: 'বিজ্ঞান ও প্রযুক্তি', is_active: true },
  { id: 4, name_en: 'Health & Medicine', name_bn: 'স্বাস্থ্য ও চিকিৎসা', is_active: true },
  { id: 5, name_en: 'Education', name_bn: 'শিক্ষা', is_active: true },
  { id: 6, name_en: 'Environment & Climate', name_bn: 'পরিবেশ ও জলবায়ু', is_active: true },
  { id: 7, name_en: 'Sports', name_bn: 'খেলাধুলা', is_active: true },
  { id: 8, name_en: 'Culture & Entertainment', name_bn: 'সংস্কৃতি ও বিনোদন', is_active: true },
  { id: 9, name_en: 'Crime & Law', name_bn: 'অপরাধ ও আইন', is_active: true },
  { id: 10, name_en: 'Infrastructure & Development', name_bn: 'পরিকাঠামো ও উন্নয়ন', is_active: true },
  { id: 11, name_en: 'Foreign Affairs & Geopolitics', name_bn: 'পররাষ্ট্র ও ভূরাজনীতি', is_active: true },
  { id: 12, name_en: 'Society & Civic Issues', name_bn: 'সমাজ ও নাগরিক বিষয়', is_active: true },
];

export const SEED_SOURCES: SourceRecord[] = [
  {
    id: 'src-the-hindu',
    name: 'The Hindu',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: [
      'https://www.thehindu.com/news/national/feeder/default.rss',
      'https://www.thehindu.com/news/international/feeder/default.rss',
    ],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-hindustan-times',
    name: 'Hindustan Times',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: [
      'https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml',
      'https://www.hindustantimes.com/feeds/rss/cities/kolkata-news/rssfeed.xml',
    ],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-toi',
    name: 'The Times of India',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: [
      'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms',
      'https://timesofindia.indiatimes.com/rssfeeds/-2128830821.cms',
    ],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-business-standard',
    name: 'Business Standard',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: ['https://www.business-standard.com/rss/home_page_top_stories.rss'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-sangbad-pratidin',
    name: 'Sangbad Pratidin',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://www.sangbadpratidin.in/feed/'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official Bengali RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-uttarbanga-sambad',
    name: 'Uttarbanga Sambad',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://uttarbangasambad.com/feed/'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official North Bengal RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-prabhat-khabar',
    name: 'Prabhat Khabar',
    language: 'hi',
    default_geography: 'State',
    direct_rss_urls: ['https://www.prabhatkhabar.com/feed'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.',
    is_active: true,
  },
  {
    id: 'src-tv9-bangla',
    name: 'TV9 Bangla',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://tv9bangla.com/feed'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official Bengali RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-abp-ananda',
    name: 'ABP Ananda',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: [
      'https://bengali.abplive.com/news/feed',
      'https://bengali.abplive.com/states/west-bengal/feed',
    ],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official Bengali RSS verified (HTTP 200; robots.txt Allow: /). Exempted under v2.0 broadcast-digital policy.',
    is_active: true,
  },
  {
    id: 'src-zee-24-ghanta',
    name: 'Zee 24 Ghanta',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://zeenews.india.com/bengali/rss.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official Bengali RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-bbc-bangla',
    name: 'BBC News Bangla',
    language: 'bn',
    default_geography: 'International',
    direct_rss_urls: ['https://feeds.bbci.co.uk/bengali/rss.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official Bengali RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-economic-times',
    name: 'The Economic Times',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: ['https://economictimes.indiatimes.com/rssfeedstopstories.cms'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-livemint',
    name: 'LiveMint',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: ['https://www.livemint.com/rss/news'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-ndtv',
    name: 'NDTV',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: ['https://feeds.feedburner.com/ndtvnews-india-news'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-bbc-india',
    name: 'BBC News (India)',
    language: 'en',
    default_geography: 'International',
    direct_rss_urls: ['https://feeds.bbci.co.uk/news/world/asia/india/rss.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-al-jazeera',
    name: 'Al Jazeera',
    language: 'en',
    default_geography: 'International',
    direct_rss_urls: ['https://www.aljazeera.com/xml/rss/all.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Direct official RSS verified (HTTP 200).',
    is_active: true,
  },
  {
    id: 'src-amar-ujala',
    name: 'Amar Ujala',
    language: 'hi',
    default_geography: 'National',
    direct_rss_urls: ['https://www.amarujala.com/rss/india-news.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.',
    is_active: true,
  },
  {
    id: 'src-bbc-hindi',
    name: 'BBC Hindi',
    language: 'hi',
    default_geography: 'International',
    direct_rss_urls: ['https://feeds.bbci.co.uk/hindi/rss.xml'],
    discovery_rss_urls: [],
    direct_rss_status: '200_ok',
    legal_status: 'approved',
    clearance_notes: 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.',
    is_active: true,
  },
  {
    id: 'src-indian-express',
    name: 'The Indian Express',
    language: 'en',
    default_geography: 'National',
    direct_rss_urls: ['https://indianexpress.com/feed/'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:indianexpress.com&hl=en-IN&gl=IN&ceid=IN:en'],
    direct_rss_status: '403_discovery_only',
    legal_status: 'restricted',
    clearance_notes: 'Direct RSS returned HTTP 403; use discovery index only when legally cleared.',
    is_active: false,
  },
  {
    id: 'src-telegraph',
    name: 'The Telegraph',
    language: 'en',
    default_geography: 'State',
    direct_rss_urls: ['https://www.telegraphindia.com/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:telegraphindia.com&hl=en-IN&gl=IN&ceid=IN:en'],
    direct_rss_status: '403_discovery_only',
    legal_status: 'restricted',
    clearance_notes: 'Direct RSS returned HTTP 403; held for clearance.',
    is_active: false,
  },
  {
    id: 'src-statesman',
    name: 'The Statesman',
    language: 'en',
    default_geography: 'State',
    direct_rss_urls: ['https://www.thestatesman.com/feed'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:thestatesman.com&hl=en-IN&gl=IN&ceid=IN:en'],
    direct_rss_status: '500_discovery_only',
    legal_status: 'restricted',
    clearance_notes: 'Direct RSS returned HTTP 500; discovery fallback configured.',
    is_active: false,
  },
  {
    id: 'src-anandabazar',
    name: 'Anandabazar Patrika',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://www.anandabazar.com/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:anandabazar.com&hl=bn&gl=IN&ceid=IN:bn'],
    direct_rss_status: '403_discovery_only',
    legal_status: 'restricted',
    clearance_notes: 'Direct RSS returned HTTP 403; held for clearance.',
    is_active: false,
  },
  {
    id: 'src-bartaman',
    name: 'Bartaman',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://bartamanpatrika.com/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:bartamanpatrika.com&hl=bn&gl=IN&ceid=IN:bn'],
    direct_rss_status: '404_discovery_only',
    legal_status: 'inaccessible',
    clearance_notes: 'Direct RSS returned HTTP 404.',
    is_active: false,
  },
  {
    id: 'src-ei-samay',
    name: 'Ei Samay',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://eisamay.com/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:eisamay.com&hl=bn&gl=IN&ceid=IN:bn'],
    direct_rss_status: '410_discovery_only',
    legal_status: 'inaccessible',
    clearance_notes: 'Direct RSS returned HTTP 410.',
    is_active: false,
  },
  {
    id: 'src-aajkaal',
    name: 'Aajkaal',
    language: 'bn',
    default_geography: 'State',
    direct_rss_urls: ['https://www.aajkaal.in/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:aajkaal.in&hl=bn&gl=IN&ceid=IN:bn'],
    direct_rss_status: '404_discovery_only',
    legal_status: 'inaccessible',
    clearance_notes: 'Direct RSS returned HTTP 404.',
    is_active: false,
  },
  {
    id: 'src-punjab-kesari',
    name: 'Punjab Kesari',
    language: 'hi',
    default_geography: 'National',
    direct_rss_urls: ['https://www.punjabkesari.in/rss.xml'],
    discovery_rss_urls: ['https://news.google.com/rss/search?q=site:punjabkesari.in&hl=hi&gl=IN&ceid=IN:hi'],
    direct_rss_status: '404_discovery_only',
    legal_status: 'inaccessible',
    clearance_notes: 'Hindi source (original Hindi headline + direct link ONLY). Direct RSS returned HTTP 404.',
    is_active: false,
  },
];

interface LocalStoreData {
  users: CruxlyUser[];
  preferences: Record<string, UserPreferences>;
  genres: GenreRecord[];
  sources: SourceRecord[];
  stories: StoryRecord[];
  issues: IssueReportRecord[];
  auditLogs: AuditLogRecord[];
  healthChecks: HealthCheckRecord[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), '.data');
const LOCAL_DATA_FILE = path.join(LOCAL_DATA_DIR, 'cruxly-local.json');

let neonBootstrapped = false;
let neonBootstrapPromise: Promise<void> | null = null;

export function isNeonConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().startsWith('postgres'));
}

function getSql() {
  if (!isNeonConfigured()) {
    throw new Error('DATABASE_URL is not configured');
  }
  return neon(process.env.DATABASE_URL!.trim());
}

export function defaultPreferencesFor(email: string): UserPreferences {
  const priorities: Record<string, PriorityLevel> = {};
  for (const g of SEED_GENRES) {
    priorities[g.name_en] = 'Medium';
  }
  return {
    user_email: email.toLowerCase(),
    preferred_state: 'West Bengal',
    preferred_language: 'bilingual',
    default_summary_length: 'standard',
    category_length_overrides: {},
    genre_priorities: priorities,
    included_sources: [],
    excluded_sources: [],
    updated_at: new Date().toISOString(),
  };
}

function readLocalStore(): LocalStoreData {
  try {
    if (fs.existsSync(LOCAL_DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DATA_FILE, 'utf8')) as LocalStoreData;
      if (parsed && Array.isArray(parsed.genres) && Array.isArray(parsed.sources)) {
        return parsed;
      }
    }
  } catch {
    // Re-initialize cleanly below if local cache file is corrupt
  }
  const initial: LocalStoreData = {
    users: [],
    preferences: {},
    genres: [...SEED_GENRES],
    sources: [...SEED_SOURCES],
    stories: [],
    issues: [],
    auditLogs: [],
    healthChecks: [
      {
        service_name: 'Neon PostgreSQL',
        status: 'Warning',
        details: 'Preview mode active (DATABASE_URL not yet configured; using local JSON persistence).',
        last_checked_at: new Date().toISOString(),
      },
      {
        service_name: 'Direct Official RSS Feeds',
        status: 'Healthy',
        details: '7 verified direct official RSS publishers active; 8 discovery-only sources held for clearance.',
        last_checked_at: new Date().toISOString(),
      },
      {
        service_name: 'Gemini Editorial Synthesis',
        status: process.env.GEMINI_API_KEY ? 'Healthy' : 'Warning',
        details: process.env.GEMINI_API_KEY
          ? 'Server-side Gemini API configured for bilingual EN/BN synthesis and Bangla Akademi proofing.'
          : 'GEMINI_API_KEY not detected in server environment.',
        last_checked_at: new Date().toISOString(),
      },
    ],
  };
  writeLocalStore(initial);
  return initial;
}

function writeLocalStore(data: LocalStoreData): void {
  if (!fs.existsSync(LOCAL_DATA_DIR)) {
    fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export async function ensureNeonBootstrapped(): Promise<void> {
  if (!isNeonConfigured() || neonBootstrapped) return;
  if (neonBootstrapPromise) return neonBootstrapPromise;

  neonBootstrapPromise = (async () => {
    const sql = getSql();
    const check = await sql`SELECT to_regclass('public.system_health') AS tbl`;
    const exists = Boolean((check[0] as { tbl?: string | null } | undefined)?.tbl);
    if (exists) {
      neonBootstrapped = true;
      return;
    }

    const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const rawSql = fs.readFileSync(schemaPath, 'utf8');
      const withoutComments = rawSql.replace(/^\s*--.*$/gm, '');
      const statements = withoutComments
        .split(/;\s*\n/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      for (const stmt of statements) {
        await sql.query(stmt);
      }
    }
    neonBootstrapped = true;
  })();

  try {
    await neonBootstrapPromise;
  } finally {
    neonBootstrapPromise = null;
  }
}

export function getSuperAdminEmail(): string {
  return (process.env.SUPER_ADMIN_EMAIL || 'cjoy.socialm@gmail.com').trim().toLowerCase();
}

export async function upsertGoogleUser(email: string, displayName: string): Promise<CruxlyUser> {
  const normalized = email.trim().toLowerCase();
  const isSuper = normalized === getSuperAdminEmail();
  const now = new Date().toISOString();

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const existing = await sql`
      SELECT id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
      FROM users WHERE email = ${normalized} LIMIT 1
    `;
    if (existing.length > 0) {
      const row = existing[0] as unknown as CruxlyUser;
      if (isSuper && (!row.is_super_admin || row.account_status !== 'approved')) {
        const updated = await sql`
          UPDATE users
          SET display_name = ${displayName || row.display_name},
              account_status = 'approved',
              is_super_admin = TRUE,
              roles = ${['super_admin']},
              approved_by = COALESCE(approved_by, 'system_bootstrap'),
              approved_at = COALESCE(approved_at, NOW())
          WHERE email = ${normalized}
          RETURNING id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
        `;
        return updated[0] as unknown as CruxlyUser;
      }
      return row;
    }

    const inserted = await sql`
      INSERT INTO users (email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at)
      VALUES (
        ${normalized},
        ${displayName || normalized.split('@')[0]},
        ${isSuper ? 'approved' : 'pending'},
        ${isSuper ? ['super_admin'] : ['reader']},
        ${isSuper},
        FALSE,
        ${isSuper ? 'system_bootstrap' : null},
        ${isSuper ? now : null}
      )
      RETURNING id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
    `;
    await sql`
      INSERT INTO user_preferences (user_email)
      VALUES (${normalized})
      ON CONFLICT (user_email) DO NOTHING
    `;
    return inserted[0] as unknown as CruxlyUser;
  }

  const store = readLocalStore();
  let user = store.users.find((u) => u.email === normalized);
  if (!user) {
    user = {
      id: crypto.randomUUID(),
      email: normalized,
      display_name: displayName || normalized.split('@')[0],
      account_status: isSuper ? 'approved' : 'pending',
      roles: isSuper ? ['super_admin'] : ['reader'],
      is_super_admin: isSuper,
      onboarding_completed: false,
      approved_by: isSuper ? 'system_bootstrap' : null,
      approved_at: isSuper ? now : null,
      created_at: now,
    };
    store.users.push(user);
    if (!store.preferences[normalized]) {
      store.preferences[normalized] = defaultPreferencesFor(normalized);
    }
    writeLocalStore(store);
  } else if (isSuper && (!user.is_super_admin || user.account_status !== 'approved')) {
    user.is_super_admin = true;
    user.account_status = 'approved';
    user.roles = Array.from(new Set([...user.roles, 'super_admin'])) as AdminRole[];
    writeLocalStore(store);
  }
  return user;
}

export async function getUserByEmail(email: string): Promise<CruxlyUser | null> {
  const normalized = email.trim().toLowerCase();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
      FROM users WHERE email = ${normalized} LIMIT 1
    `;
    return rows.length ? (rows[0] as unknown as CruxlyUser) : null;
  }
  const store = readLocalStore();
  return store.users.find((u) => u.email === normalized) || null;
}

export async function listUsers(): Promise<CruxlyUser[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
      FROM users ORDER BY created_at DESC
    `;
    return rows as unknown as CruxlyUser[];
  }
  const store = readLocalStore();
  return [...store.users].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function updateUserAccess(
  targetEmail: string,
  updates: { account_status?: AccountStatus; roles?: AdminRole[] },
  actor: CruxlyUser,
): Promise<CruxlyUser> {
  const normalized = targetEmail.trim().toLowerCase();
  const current = await getUserByEmail(normalized);
  if (!current) throw new Error('User not found');

  // Strict RBAC anti-escalation guardrails
  if (current.is_super_admin && !actor.is_super_admin) {
    throw new Error('Only Super Admin can modify a Super Admin account.');
  }
  if (updates.roles && !actor.is_super_admin) {
    throw new Error('Only Super Admin can assign or revoke administrative roles.');
  }
  if (current.email === actor.email && updates.account_status && updates.account_status !== 'approved') {
    throw new Error('You cannot downgrade your own account status.');
  }

  const nextStatus = updates.account_status ?? current.account_status;
  const nextRoles: AdminRole[] = updates.roles
    ? (Array.from(new Set(updates.roles.length ? updates.roles : ['reader'])) as AdminRole[])
    : current.roles;
  const now = new Date().toISOString();

  let updatedUser: CruxlyUser;
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      UPDATE users
      SET account_status = ${nextStatus},
          roles = ${nextRoles},
          approved_by = ${nextStatus === 'approved' ? actor.email : current.approved_by || null},
          approved_at = ${nextStatus === 'approved' ? now : current.approved_at || null}
      WHERE email = ${normalized}
      RETURNING id, email, display_name, account_status, roles, is_super_admin, onboarding_completed, approved_by, approved_at, created_at
    `;
    updatedUser = rows[0] as unknown as CruxlyUser;
  } else {
    const store = readLocalStore();
    const idx = store.users.findIndex((u) => u.email === normalized);
    if (idx === -1) throw new Error('User not found');
    store.users[idx] = {
      ...store.users[idx],
      account_status: nextStatus,
      roles: nextRoles,
      approved_by: nextStatus === 'approved' ? actor.email : store.users[idx].approved_by,
      approved_at: nextStatus === 'approved' ? now : store.users[idx].approved_at,
    };
    updatedUser = store.users[idx];
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actor.email,
    action: 'USER_ACCESS_UPDATED',
    target_table: 'users',
    target_id: normalized,
    before_state: { account_status: current.account_status, roles: current.roles },
    after_state: { account_status: updatedUser.account_status, roles: updatedUser.roles },
    outcome: 'success',
  });

  return updatedUser;
}

export async function getPreferences(email: string): Promise<UserPreferences> {
  const normalized = email.trim().toLowerCase();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT user_email, preferred_state, preferred_language, default_summary_length,
             category_length_overrides, genre_priorities, included_sources, excluded_sources, updated_at
      FROM user_preferences WHERE user_email = ${normalized} LIMIT 1
    `;
    if (rows.length > 0) {
      return rows[0] as unknown as UserPreferences;
    }
    const def = defaultPreferencesFor(normalized);
    await sql`
      INSERT INTO user_preferences (user_email, preferred_state, preferred_language, default_summary_length, category_length_overrides, genre_priorities, included_sources, excluded_sources)
      VALUES (${def.user_email}, ${def.preferred_state}, ${def.preferred_language}, ${def.default_summary_length}, ${JSON.stringify(def.category_length_overrides)}::jsonb, ${JSON.stringify(def.genre_priorities)}::jsonb, ${def.included_sources}, ${def.excluded_sources})
      ON CONFLICT (user_email) DO NOTHING
    `;
    return def;
  }

  const store = readLocalStore();
  if (!store.preferences[normalized]) {
    store.preferences[normalized] = defaultPreferencesFor(normalized);
    writeLocalStore(store);
  }
  return store.preferences[normalized];
}

export async function savePreferences(email: string, patch: Partial<UserPreferences>): Promise<UserPreferences> {
  const normalized = email.trim().toLowerCase();
  const existing = await getPreferences(normalized);
  const merged: UserPreferences = {
    ...existing,
    ...patch,
    user_email: normalized,
    updated_at: new Date().toISOString(),
  };

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      INSERT INTO user_preferences (user_email, preferred_state, preferred_language, default_summary_length, category_length_overrides, genre_priorities, included_sources, excluded_sources, updated_at)
      VALUES (
        ${merged.user_email},
        ${merged.preferred_state},
        ${merged.preferred_language},
        ${merged.default_summary_length},
        ${JSON.stringify(merged.category_length_overrides || {})}::jsonb,
        ${JSON.stringify(merged.genre_priorities || {})}::jsonb,
        ${merged.included_sources || []},
        ${merged.excluded_sources || []},
        NOW()
      )
      ON CONFLICT (user_email) DO UPDATE SET
        preferred_state = EXCLUDED.preferred_state,
        preferred_language = EXCLUDED.preferred_language,
        default_summary_length = EXCLUDED.default_summary_length,
        category_length_overrides = EXCLUDED.category_length_overrides,
        genre_priorities = EXCLUDED.genre_priorities,
        included_sources = EXCLUDED.included_sources,
        excluded_sources = EXCLUDED.excluded_sources,
        updated_at = NOW()
    `;
    return merged;
  }

  const store = readLocalStore();
  store.preferences[normalized] = merged;
  writeLocalStore(store);
  return merged;
}

export async function markOnboardingCompleted(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`UPDATE users SET onboarding_completed = TRUE WHERE email = ${normalized}`;
    return;
  }
  const store = readLocalStore();
  const user = store.users.find((u) => u.email === normalized);
  if (user) {
    user.onboarding_completed = true;
    writeLocalStore(store);
  }
}

export async function listGenres(): Promise<GenreRecord[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`SELECT id, name_en, name_bn, is_active FROM genres ORDER BY id ASC`;
    return rows as unknown as GenreRecord[];
  }
  return [...readLocalStore().genres].sort((a, b) => a.id - b.id);
}

export async function createGenre(nameEn: string, nameBn: string, actorEmail: string): Promise<GenreRecord> {
  let created: GenreRecord;
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO genres (name_en, name_bn, is_active) VALUES (${nameEn.trim()}, ${nameBn.trim()}, TRUE)
      RETURNING id, name_en, name_bn, is_active
    `;
    created = rows[0] as unknown as GenreRecord;
  } else {
    const store = readLocalStore();
    const nextId = Math.max(0, ...store.genres.map((g) => g.id)) + 1;
    created = { id: nextId, name_en: nameEn.trim(), name_bn: nameBn.trim(), is_active: true };
    store.genres.push(created);
    writeLocalStore(store);
  }
  await writeAuditLog({
    actor_email: actorEmail,
    action: 'GENRE_CREATED',
    target_table: 'genres',
    target_id: String(created.id),
    before_state: {},
    after_state: created as unknown as Record<string, unknown>,
    outcome: 'success',
  });
  return created;
}

export async function updateGenre(
  id: number,
  patch: Partial<Pick<GenreRecord, 'name_en' | 'name_bn' | 'is_active'>>,
  actorEmail: string,
): Promise<GenreRecord> {
  const genres = await listGenres();
  const before = genres.find((g) => g.id === id);
  if (!before) throw new Error('Genre not found');

  const next: GenreRecord = {
    id: before.id,
    name_en: patch.name_en?.trim() || before.name_en,
    name_bn: patch.name_bn?.trim() || before.name_bn,
    is_active: patch.is_active ?? before.is_active,
  };

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`UPDATE genres SET name_en = ${next.name_en}, name_bn = ${next.name_bn}, is_active = ${next.is_active} WHERE id = ${id}`;
    if (next.name_en !== before.name_en) {
      await sql`UPDATE stories SET primary_genre = ${next.name_en} WHERE primary_genre = ${before.name_en}`;
    }
  } else {
    const store = readLocalStore();
    const idx = store.genres.findIndex((g) => g.id === id);
    if (idx !== -1) store.genres[idx] = next;
    if (next.name_en !== before.name_en) {
      for (const s of store.stories) {
        if (s.primary_genre === before.name_en) s.primary_genre = next.name_en;
      }
    }
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'GENRE_UPDATED',
    target_table: 'genres',
    target_id: String(id),
    before_state: before as unknown as Record<string, unknown>,
    after_state: next as unknown as Record<string, unknown>,
    outcome: 'success',
  });
  return next;
}

export async function deleteGenreAndReassign(
  id: number,
  reassignToNameEn: string,
  actorEmail: string,
): Promise<void> {
  const genres = await listGenres();
  const target = genres.find((g) => g.id === id);
  if (!target) throw new Error('Genre not found');
  if (target.name_en === reassignToNameEn) throw new Error('Cannot reassign to the genre being removed.');

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`UPDATE stories SET primary_genre = ${reassignToNameEn} WHERE primary_genre = ${target.name_en}`;
    await sql`DELETE FROM genres WHERE id = ${id}`;
  } else {
    const store = readLocalStore();
    for (const s of store.stories) {
      if (s.primary_genre === target.name_en) s.primary_genre = reassignToNameEn;
    }
    store.genres = store.genres.filter((g) => g.id !== id);
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'GENRE_DELETED_AND_REASSIGNED',
    target_table: 'genres',
    target_id: String(id),
    before_state: target as unknown as Record<string, unknown>,
    after_state: { reassigned_to: reassignToNameEn },
    outcome: 'success',
  });
}

export async function listSources(): Promise<SourceRecord[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT s.id, s.name, s.language, s.default_geography, s.direct_rss_urls, s.discovery_rss_urls,
             s.direct_rss_status, s.legal_status, s.clearance_notes, s.reviewed_at, s.is_active,
             s.last_checked_at, s.last_error,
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
    return rows as unknown as SourceRecord[];
  }
  const store = readLocalStore();
  const cutoffMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const counts7d = new Map<string, number>();
  const countsTotal = new Map<string, number>();
  for (const st of store.stories) {
    if (st.status !== 'published') continue;
    const isRecent = new Date(st.published_at).getTime() >= cutoffMs;
    const seenForStory = new Set<string>();
    for (const ref of st.references || []) {
      const key = ref.source_name.toLowerCase();
      if (seenForStory.has(key)) continue;
      seenForStory.add(key);
      countsTotal.set(key, (countsTotal.get(key) || 0) + 1);
      if (isRecent) counts7d.set(key, (counts7d.get(key) || 0) + 1);
    }
  }
  return [...store.sources]
    .map((s) => ({
      ...s,
      stories_7d: counts7d.get(s.name.toLowerCase()) || 0,
      total_stories: countsTotal.get(s.name.toLowerCase()) || 0,
    }))
    .sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.name.localeCompare(b.name));
}

export async function updateSource(
  id: string,
  patch: Partial<Pick<SourceRecord, 'legal_status' | 'clearance_notes' | 'is_active' | 'direct_rss_urls' | 'discovery_rss_urls' | 'direct_rss_status' | 'last_error'>>,
  actorEmail: string,
): Promise<SourceRecord> {
  const all = await listSources();
  const before = all.find((s) => s.id === id);
  if (!before) throw new Error('Source not found');

  const legalStatus: LegalStatus = patch.legal_status ?? before.legal_status;
  // Enforce DPR rule: only legally approved sources may be active for ingestion
  const isActive = legalStatus === 'approved' ? (patch.is_active ?? before.is_active) : false;
  const now = new Date().toISOString();

  const next: SourceRecord = {
    ...before,
    ...patch,
    legal_status: legalStatus,
    is_active: isActive,
    reviewed_at: now,
  };

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      UPDATE sources
      SET legal_status = ${next.legal_status},
          clearance_notes = ${next.clearance_notes || null},
          is_active = ${next.is_active},
          direct_rss_urls = ${next.direct_rss_urls},
          discovery_rss_urls = ${next.discovery_rss_urls},
          direct_rss_status = ${next.direct_rss_status},
          reviewed_at = NOW()
      WHERE id = ${id}
    `;
  } else {
    const store = readLocalStore();
    const idx = store.sources.findIndex((s) => s.id === id);
    if (idx !== -1) store.sources[idx] = next;
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'SOURCE_UPDATED',
    target_table: 'sources',
    target_id: id,
    before_state: { legal_status: before.legal_status, is_active: before.is_active },
    after_state: { legal_status: next.legal_status, is_active: next.is_active, clearance_notes: next.clearance_notes },
    outcome: 'success',
  });
  return next;
}

export async function createSource(
  input: Omit<SourceRecord, 'id'>,
  actorEmail: string,
): Promise<SourceRecord> {
  const cleanName = input.name.trim();
  if (/ganashakti/i.test(cleanName)) {
    throw new Error('This source is permanently excluded under Cruxly editorial policy.');
  }
  const legalStatus = input.legal_status || 'pending_review';
  const isActive = legalStatus === 'approved' ? Boolean(input.is_active) : false;

  let created: SourceRecord;
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO sources (name, language, default_geography, direct_rss_urls, discovery_rss_urls, direct_rss_status, legal_status, clearance_notes, is_active, reviewed_at)
      VALUES (
        ${cleanName},
        ${input.language},
        ${input.default_geography},
        ${input.direct_rss_urls},
        ${input.discovery_rss_urls},
        ${input.direct_rss_status || 'pending'},
        ${legalStatus},
        ${input.clearance_notes || null},
        ${isActive},
        NOW()
      )
      RETURNING id, name, language, default_geography, direct_rss_urls, discovery_rss_urls,
                direct_rss_status, legal_status, clearance_notes, reviewed_at, is_active, last_checked_at, last_error
    `;
    created = rows[0] as unknown as SourceRecord;
  } else {
    const store = readLocalStore();
    created = {
      ...input,
      id: `src-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      legal_status: legalStatus,
      is_active: isActive,
      reviewed_at: new Date().toISOString(),
    };
    store.sources.push(created);
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'SOURCE_CREATED',
    target_table: 'sources',
    target_id: created.id,
    before_state: {},
    after_state: { name: created.name, legal_status: created.legal_status, is_active: created.is_active },
    outcome: 'success',
  });
  return created;
}

export async function recordSourceCheck(sourceName: string, ok: boolean, detail: string): Promise<void> {
  const now = new Date().toISOString();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      UPDATE sources
      SET last_checked_at = NOW(),
          last_error = ${ok ? null : detail.slice(0, 300)}
      WHERE name = ${sourceName}
    `;
    return;
  }
  const store = readLocalStore();
  const src = store.sources.find((s) => s.name === sourceName);
  if (src) {
    src.last_checked_at = now;
    src.last_error = ok ? null : detail.slice(0, 300);
    writeLocalStore(store);
  }
}

export interface StoryQueryFilters {
  edition?: EditionSlot | 'all';
  geography?: Geography | 'all';
  genre?: string;
  source?: string;
  keyword?: string;
  dateFrom?: string;
  dateTo?: string;
  includeModeration?: boolean;
  limit?: number;
  offset?: number;
}

export async function listStories(filters: StoryQueryFilters = {}): Promise<{ stories: StoryRecord[]; total: number }> {
  const limit = Math.min(Math.max(filters.limit ?? 30, 1), 100);
  const offset = Math.max(filters.offset ?? 0, 0);

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT s.id, s.headline_en, s.headline_bn, s.primary_genre, s.secondary_genres, s.geography,
             s.state_name, s.edition_slot, s.is_breaking, s.summary_en, s.summary_bn,
             s.image_url, s.image_credit, s.image_license, s.status, s.withheld_reason,
             s.published_at, s.updated_at, s.expires_at,
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', r.id,
                   'source_name', r.source_name,
                   'article_url', r.article_url,
                   'hindi_original_headline', r.hindi_original_headline
                 )
               ) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      WHERE s.expires_at > NOW()
        AND (${Boolean(filters.includeModeration)} = TRUE OR s.status = 'published')
      GROUP BY s.id
      ORDER BY s.is_breaking DESC, s.published_at DESC
      LIMIT 300
    `;
    const all = rows as unknown as StoryRecord[];
    return filterAndPaginateStories(all, filters, limit, offset);
  }

  const store = readLocalStore();
  const nowMs = Date.now();
  const active = store.stories.filter((s) => {
    const exp = Date.parse(s.expires_at);
    if (!Number.isNaN(exp) && exp <= nowMs) return false;
    if (!filters.includeModeration && s.status !== 'published') return false;
    return true;
  });
  active.sort((a, b) => {
    if (a.is_breaking !== b.is_breaking) return Number(b.is_breaking) - Number(a.is_breaking);
    return b.published_at.localeCompare(a.published_at);
  });
  return filterAndPaginateStories(active, filters, limit, offset);
}

function filterAndPaginateStories(
  items: StoryRecord[],
  filters: StoryQueryFilters,
  limit: number,
  offset: number,
): { stories: StoryRecord[]; total: number } {
  let filtered = items;
  if (filters.edition && filters.edition !== 'all') {
    filtered = filtered.filter((s) => s.edition_slot === filters.edition);
  }
  if (filters.geography && filters.geography !== 'all') {
    filtered = filtered.filter((s) => s.geography === filters.geography);
  }
  if (filters.genre && filters.genre !== 'all') {
    filtered = filtered.filter(
      (s) => s.primary_genre === filters.genre || (s.secondary_genres || []).includes(filters.genre!),
    );
  }
  if (filters.source && filters.source !== 'all') {
    filtered = filtered.filter((s) =>
      (s.references || []).some((r) => r.source_name.toLowerCase() === filters.source!.toLowerCase()),
    );
  }
  if (filters.dateFrom) {
    const fromMs = Date.parse(`${filters.dateFrom}T00:00:00+05:30`);
    if (!Number.isNaN(fromMs)) {
      filtered = filtered.filter((s) => Date.parse(s.published_at) >= fromMs);
    }
  }
  if (filters.dateTo) {
    const toMs = Date.parse(`${filters.dateTo}T23:59:59+05:30`);
    if (!Number.isNaN(toMs)) {
      filtered = filtered.filter((s) => Date.parse(s.published_at) <= toMs);
    }
  }
  if (filters.keyword && filters.keyword.trim()) {
    const q = filters.keyword.trim().toLowerCase();
    filtered = filtered.filter((s) => {
      const hay = [
        s.headline_en,
        s.headline_bn || '',
        s.primary_genre,
        s.state_name || '',
        s.summary_en?.brief || '',
        s.summary_en?.standard || '',
        s.summary_bn?.brief || '',
        ...(s.references || []).map((r) => `${r.source_name} ${r.hindi_original_headline || ''}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }
  return {
    stories: filtered.slice(offset, offset + limit),
    total: filtered.length,
  };
}

export async function getStoryById(id: string): Promise<StoryRecord | null> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT s.id, s.headline_en, s.headline_bn, s.primary_genre, s.secondary_genres, s.geography,
             s.state_name, s.edition_slot, s.is_breaking, s.summary_en, s.summary_bn,
             s.image_url, s.image_credit, s.image_license, s.status, s.withheld_reason,
             s.published_at, s.updated_at, s.expires_at,
             COALESCE(
               json_agg(
                 json_build_object(
                   'id', r.id,
                   'source_name', r.source_name,
                   'article_url', r.article_url,
                   'hindi_original_headline', r.hindi_original_headline
                 )
               ) FILTER (WHERE r.id IS NOT NULL),
               '[]'::json
             ) AS references
      FROM stories s
      LEFT JOIN story_references r ON r.story_id = s.id
      WHERE s.id = ${id}
      GROUP BY s.id
      LIMIT 1
    `;
    return rows.length ? (rows[0] as unknown as StoryRecord) : null;
  }
  const store = readLocalStore();
  return store.stories.find((s) => s.id === id) || null;
}

export async function getRelatedStories(storyId: string, limit = 4): Promise<StoryRecord[]> {
  const story = await getStoryById(storyId);
  if (!story) return [];
  const { stories } = await listStories({ limit: 80 });
  return stories
    .filter((s) => s.id !== storyId && (s.primary_genre === story.primary_genre || s.geography === story.geography))
    .slice(0, limit);
}

export async function getLatestStoryMarker(): Promise<{ latestId: string | null; latestPublishedAt: string | null; count: number }> {
  const { stories, total } = await listStories({ limit: 1 });
  return {
    latestId: stories[0]?.id ?? null,
    latestPublishedAt: stories[0]?.published_at ?? null,
    count: total,
  };
}

export async function saveStory(story: Omit<StoryRecord, 'id' | 'expires_at'> & { id?: string; cluster_hash?: string }): Promise<StoryRecord> {
  const publishedIso = story.published_at || new Date().toISOString();
  const expiresIso = new Date(Date.parse(publishedIso) + 90 * 24 * 60 * 60 * 1000).toISOString();
  const id = story.id || crypto.randomUUID();
  const refs: StoryReference[] = (story.references || []).map((r) => ({
    id: r.id || crypto.randomUUID(),
    story_id: id,
    source_name: r.source_name,
    article_url: r.article_url,
    hindi_original_headline: r.hindi_original_headline ?? null,
  }));

  const full: StoryRecord = {
    ...story,
    id,
    published_at: publishedIso,
    expires_at: expiresIso,
    references: refs,
  };

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const hash = story.cluster_hash || crypto.createHash('sha256').update(full.headline_en.toLowerCase()).digest('hex').slice(0, 32);
    const existing = await sql`SELECT id FROM stories WHERE cluster_hash = ${hash} LIMIT 1`;
    if (existing.length > 0) {
      const existingId = String((existing[0] as { id: string }).id);
      await sql`
        UPDATE stories
        SET headline_en = ${full.headline_en},
            headline_bn = ${full.headline_bn || null},
            summary_en = ${JSON.stringify(full.summary_en)}::jsonb,
            summary_bn = ${full.summary_bn ? JSON.stringify(full.summary_bn) : null}::jsonb,
            updated_at = NOW()
        WHERE id = ${existingId}
      `;
      for (const r of refs) {
        await sql`
          INSERT INTO story_references (story_id, source_name, article_url, hindi_original_headline)
          VALUES (${existingId}, ${r.source_name}, ${r.article_url}, ${r.hindi_original_headline || null})
          ON CONFLICT (story_id, article_url) DO NOTHING
        `;
      }
      return (await getStoryById(existingId)) || { ...full, id: existingId };
    }

    await sql`
      INSERT INTO stories (
        id, cluster_hash, headline_en, headline_bn, primary_genre, secondary_genres, geography,
        state_name, edition_slot, is_breaking, summary_en, summary_bn, image_url, image_credit,
        image_license, status, withheld_reason, published_at, expires_at
      ) VALUES (
        ${full.id}::uuid,
        ${hash},
        ${full.headline_en},
        ${full.headline_bn || null},
        ${full.primary_genre},
        ${full.secondary_genres || []},
        ${full.geography},
        ${full.state_name || null},
        ${full.edition_slot},
        ${full.is_breaking},
        ${JSON.stringify(full.summary_en)}::jsonb,
        ${full.summary_bn ? JSON.stringify(full.summary_bn) : null}::jsonb,
        ${full.image_url || null},
        ${full.image_credit || null},
        ${full.image_license || null},
        ${full.status},
        ${full.withheld_reason || null},
        ${full.published_at}::timestamptz,
        ${full.expires_at}::timestamptz
      )
    `;
    for (const r of refs) {
      await sql`
        INSERT INTO story_references (story_id, source_name, article_url, hindi_original_headline)
        VALUES (${full.id}::uuid, ${r.source_name}, ${r.article_url}, ${r.hindi_original_headline || null})
        ON CONFLICT (story_id, article_url) DO NOTHING
      `;
    }
    return full;
  }

  const store = readLocalStore();
  // Deduplicate by matching any normalized article URL or identical headline
  const urlSet = new Set(refs.map((r) => r.article_url));
  const existingIdx = store.stories.findIndex(
    (s) =>
      s.headline_en.toLowerCase() === full.headline_en.toLowerCase() ||
      s.references.some((r) => urlSet.has(r.article_url)),
  );
  if (existingIdx !== -1) {
    const prev = store.stories[existingIdx];
    const mergedRefsMap = new Map<string, StoryReference>();
    for (const r of [...prev.references, ...refs]) {
      mergedRefsMap.set(r.article_url, r);
    }
    store.stories[existingIdx] = {
      ...prev,
      headline_en: full.headline_en,
      headline_bn: full.headline_bn || prev.headline_bn,
      summary_en: full.summary_en,
      summary_bn: full.summary_bn || prev.summary_bn,
      updated_at: new Date().toISOString(),
      references: Array.from(mergedRefsMap.values()),
    };
    writeLocalStore(store);
    return store.stories[existingIdx];
  }

  store.stories.unshift(full);
  // Keep 90-day live window
  const nowMs = Date.now();
  store.stories = store.stories.filter((s) => Date.parse(s.expires_at) > nowMs);
  writeLocalStore(store);
  return full;
}

export async function updateStoryModeration(
  storyId: string,
  status: StoryRecord['status'],
  withheldReason: string | null,
  actorEmail: string,
): Promise<StoryRecord> {
  const before = await getStoryById(storyId);
  if (!before) throw new Error('Story not found');

  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      UPDATE stories
      SET status = ${status}, withheld_reason = ${withheldReason}, updated_at = NOW()
      WHERE id = ${storyId}::uuid
    `;
  } else {
    const store = readLocalStore();
    const idx = store.stories.findIndex((s) => s.id === storyId);
    if (idx !== -1) {
      store.stories[idx] = {
        ...store.stories[idx],
        status,
        withheld_reason: withheldReason,
        updated_at: new Date().toISOString(),
      };
      writeLocalStore(store);
    }
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'STORY_MODERATION_UPDATED',
    target_table: 'stories',
    target_id: storyId,
    before_state: { status: before.status, withheld_reason: before.withheld_reason },
    after_state: { status, withheld_reason: withheldReason },
    outcome: 'success',
  });
  return (await getStoryById(storyId))!;
}

export async function createIssueReport(input: {
  story_id: string;
  user_email: string;
  issue_type: IssueType;
  description: string;
}): Promise<IssueReportRecord> {
  const now = new Date().toISOString();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO issue_reports (story_id, user_email, issue_type, description, status)
      VALUES (${input.story_id}::uuid, ${input.user_email.toLowerCase()}, ${input.issue_type}, ${input.description.trim()}, 'Pending')
      RETURNING id, story_id, user_email, issue_type, description, status, admin_remarks, resolved_by, created_at, resolved_at
    `;
    return rows[0] as unknown as IssueReportRecord;
  }

  const store = readLocalStore();
  const story = store.stories.find((s) => s.id === input.story_id);
  const created: IssueReportRecord = {
    id: crypto.randomUUID(),
    story_id: input.story_id,
    story_headline: story?.headline_en,
    user_email: input.user_email.toLowerCase(),
    issue_type: input.issue_type,
    description: input.description.trim(),
    status: 'Pending',
    admin_remarks: null,
    resolved_by: null,
    created_at: now,
    resolved_at: null,
  };
  store.issues.unshift(created);
  writeLocalStore(store);
  return created;
}

export async function listIssueReports(): Promise<IssueReportRecord[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT i.id, i.story_id, s.headline_en AS story_headline, i.user_email, i.issue_type,
             i.description, i.status, i.admin_remarks, i.resolved_by, i.created_at, i.resolved_at
      FROM issue_reports i
      LEFT JOIN stories s ON s.id = i.story_id
      ORDER BY i.created_at DESC
    `;
    return rows as unknown as IssueReportRecord[];
  }
  const store = readLocalStore();
  return store.issues.map((i) => ({
    ...i,
    story_headline: i.story_headline || store.stories.find((s) => s.id === i.story_id)?.headline_en,
  }));
}

export async function updateIssueReport(
  id: string,
  status: IssueReportRecord['status'],
  adminRemarks: string,
  actorEmail: string,
): Promise<IssueReportRecord> {
  const now = new Date().toISOString();
  let updated: IssueReportRecord;
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      UPDATE issue_reports
      SET status = ${status},
          admin_remarks = ${adminRemarks},
          resolved_by = ${status === 'Resolved' ? actorEmail : null},
          resolved_at = ${status === 'Resolved' ? now : null}
      WHERE id = ${id}::uuid
      RETURNING id, story_id, user_email, issue_type, description, status, admin_remarks, resolved_by, created_at, resolved_at
    `;
    if (!rows.length) throw new Error('Issue report not found');
    updated = rows[0] as unknown as IssueReportRecord;
  } else {
    const store = readLocalStore();
    const idx = store.issues.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('Issue report not found');
    store.issues[idx] = {
      ...store.issues[idx],
      status,
      admin_remarks: adminRemarks,
      resolved_by: status === 'Resolved' ? actorEmail : store.issues[idx].resolved_by,
      resolved_at: status === 'Resolved' ? now : store.issues[idx].resolved_at,
    };
    updated = store.issues[idx];
    writeLocalStore(store);
  }

  await writeAuditLog({
    actor_email: actorEmail,
    action: 'ISSUE_REPORT_UPDATED',
    target_table: 'issue_reports',
    target_id: id,
    before_state: {},
    after_state: { status, admin_remarks: adminRemarks },
    outcome: 'success',
  });
  return updated;
}

export async function writeAuditLog(entry: Omit<AuditLogRecord, 'id' | 'created_at'>): Promise<void> {
  const now = new Date().toISOString();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      INSERT INTO audit_logs (actor_email, action, target_table, target_id, before_state, after_state, outcome)
      VALUES (
        ${entry.actor_email.toLowerCase()},
        ${entry.action},
        ${entry.target_table || null},
        ${entry.target_id || null},
        ${JSON.stringify(entry.before_state || {})}::jsonb,
        ${JSON.stringify(entry.after_state || {})}::jsonb,
        ${entry.outcome}
      )
    `;
    return;
  }
  const store = readLocalStore();
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    ...entry,
    actor_email: entry.actor_email.toLowerCase(),
    created_at: now,
  });
  // Retain 12 months
  const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
  store.auditLogs = store.auditLogs.filter((l) => Date.parse(l.created_at) >= cutoff);
  writeLocalStore(store);
}

export async function listAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT id, actor_email, action, target_table, target_id, before_state, after_state, outcome, created_at
      FROM audit_logs
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;
    return rows as unknown as AuditLogRecord[];
  }
  return readLocalStore().auditLogs.slice(0, limit);
}

export async function upsertHealthCheck(
  serviceName: string,
  status: HealthCheckRecord['status'],
  details: string,
): Promise<void> {
  const now = new Date().toISOString();
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    await sql`
      INSERT INTO system_health (service_name, status, details, last_checked_at)
      VALUES (${serviceName}, ${status}, ${details}, NOW())
      ON CONFLICT (service_name) DO UPDATE SET
        status = EXCLUDED.status,
        details = EXCLUDED.details,
        last_checked_at = NOW()
    `;
    return;
  }
  const store = readLocalStore();
  const idx = store.healthChecks.findIndex((h) => h.service_name === serviceName);
  const record: HealthCheckRecord = { service_name: serviceName, status, details, last_checked_at: now };
  if (idx === -1) store.healthChecks.push(record);
  else store.healthChecks[idx] = record;
  writeLocalStore(store);
}

export async function getSystemHealth(): Promise<HealthCheckRecord[]> {
  if (isNeonConfigured()) {
    await ensureNeonBootstrapped();
    const sql = getSql();
    const rows = await sql`
      SELECT service_name, status, details, last_checked_at
      FROM system_health
      ORDER BY service_name ASC
    `;
    if (rows.length > 0) return rows as unknown as HealthCheckRecord[];
    return [
      {
        service_name: 'Neon PostgreSQL',
        status: 'Healthy',
        details: 'Connected to Neon PostgreSQL (90-day live window active).',
        last_checked_at: new Date().toISOString(),
      },
    ];
  }
  return readLocalStore().healthChecks;
}
