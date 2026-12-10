export type AccountStatus = 'pending' | 'approved' | 'rejected';

export type AdminRole =
  | 'reader'
  | 'super_admin'
  | 'user_management_admin'
  | 'news_sources_admin'
  | 'categories_admin'
  | 'monitoring_admin'
  | 'reports_admin';

export type ReadingMode = 'bilingual' | 'en' | 'bn';
export type SummaryLength = 'brief' | 'standard' | 'detailed';
export type Geography = 'State' | 'National' | 'International';
export type EditionSlot = 'morning' | 'evening' | 'live';
export type PriorityLevel = 'High' | 'Medium' | 'Low';
export type LegalStatus = 'approved' | 'restricted' | 'inaccessible' | 'rejected' | 'pending_review';
export type IssueType =
  | 'incorrect_facts'
  | 'misleading_summary'
  | 'inappropriate_image'
  | 'broken_source_links'
  | 'other';

export interface CruxlyUser {
  id: string;
  email: string;
  display_name: string;
  account_status: AccountStatus;
  roles: AdminRole[];
  is_super_admin: boolean;
  onboarding_completed: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at: string;
}

export interface UserPreferences {
  user_email: string;
  preferred_state: string;
  preferred_language: ReadingMode;
  default_summary_length: SummaryLength;
  category_length_overrides: Record<string, SummaryLength>;
  genre_priorities: Record<string, PriorityLevel>;
  included_sources: string[];
  excluded_sources: string[];
  updated_at?: string;
}

export interface GenreRecord {
  id: number;
  name_en: string;
  name_bn: string;
  is_active: boolean;
}

export interface SourceRecord {
  id: string;
  name: string;
  language: 'en' | 'bn' | 'hi';
  default_geography: Geography;
  direct_rss_urls: string[];
  discovery_rss_urls: string[];
  direct_rss_status: string;
  legal_status: LegalStatus;
  clearance_notes?: string | null;
  reviewed_at?: string | null;
  is_active: boolean;
  last_checked_at?: string | null;
  last_error?: string | null;
  stories_7d?: number;
  total_stories?: number;
}

export interface StoryReference {
  id?: string;
  story_id?: string;
  source_name: string;
  article_url: string;
  hindi_original_headline?: string | null;
}

export interface StorySummaryEn {
  brief: string;
  standard: string;
  detailed?: string;
  what_happened?: string;
  important_details?: string;
  different_perspectives?: string;
  what_happens_next?: string;
  sources?: string[];
}

export interface StorySummaryBn {
  brief: string;
  standard: string;
  detailed?: string;
  what_happened?: string;
  important_details?: string;
  different_perspectives?: string;
  what_happens_next?: string;
}

export interface StoryRecord {
  id: string;
  headline_en: string;
  headline_bn?: string | null;
  primary_genre: string;
  secondary_genres: string[];
  geography: Geography;
  state_name?: string | null;
  edition_slot: EditionSlot;
  is_breaking: boolean;
  summary_en: StorySummaryEn;
  summary_bn?: StorySummaryBn | null;
  image_url?: string | null;
  image_credit?: string | null;
  image_license?: string | null;
  status: 'published' | 'flagged_review' | 'withheld_sensitive' | 'archived';
  withheld_reason?: string | null;
  published_at: string;
  updated_at?: string | null;
  expires_at: string;
  references: StoryReference[];
}

export interface SavedLocalStory {
  story_id: string;
  headline_en: string;
  headline_bn?: string | null;
  primary_genre: string;
  geography: Geography;
  state_name?: string | null;
  published_at: string;
  expires_at: string;
  saved_at: string;
  references: StoryReference[];
}

export interface IssueReportRecord {
  id: string;
  story_id: string;
  story_headline?: string;
  user_email: string;
  issue_type: IssueType;
  description: string;
  status: 'Pending' | 'Under Review' | 'Resolved';
  admin_remarks?: string | null;
  resolved_by?: string | null;
  created_at: string;
  resolved_at?: string | null;
}

export interface AuditLogRecord {
  id: string;
  actor_email: string;
  action: string;
  target_table?: string | null;
  target_id?: string | null;
  before_state: Record<string, unknown>;
  after_state: Record<string, unknown>;
  outcome: string;
  created_at: string;
}

export interface HealthCheckRecord {
  service_name: string;
  status: 'Healthy' | 'Warning' | 'Critical';
  details: string;
  last_checked_at: string;
}

export interface AuthSessionPayload {
  authenticated: boolean;
  oauthConfigured: boolean;
  databaseMode: 'neon' | 'local_preview';
  callbackUrl: string;
  user: CruxlyUser | null;
  preferences: UserPreferences | null;
}
