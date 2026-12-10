-- Cruxly DPR v2.0 — Complete Neon PostgreSQL Schema
-- Live News Retention: 90 days rolling | Audit Log Retention: 12 months
-- Saved News: Stored in browser localStorage (zero DB table needed)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.genres (
    id SERIAL PRIMARY KEY,
    name_en TEXT NOT NULL UNIQUE,
    name_bn TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.genres (name_en, name_bn, is_active) VALUES
    ('Politics & Governance', 'রাজনীতি ও শাসন', TRUE),
    ('Economy & Business', 'অর্থনীতি ও ব্যবসা', TRUE),
    ('Science & Technology', 'বিজ্ঞান ও প্রযুক্তি', TRUE),
    ('Health & Medicine', 'স্বাস্থ্য ও চিকিৎসা', TRUE),
    ('Education', 'শিক্ষা', TRUE),
    ('Environment & Climate', 'পরিবেশ ও জলবায়ু', TRUE),
    ('Sports', 'খেলাধুলা', TRUE),
    ('Culture & Entertainment', 'সংস্কৃতি ও বিনোদন', TRUE),
    ('Crime & Law', 'অপরাধ ও আইন', TRUE),
    ('Infrastructure & Development', 'পরিকাঠামো ও উন্নয়ন', TRUE),
    ('Foreign Affairs & Geopolitics', 'পররাষ্ট্র ও ভূরাজনীতি', TRUE),
    ('Society & Civic Issues', 'সমাজ ও নাগরিক বিষয়', TRUE)
ON CONFLICT (name_en) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub TEXT,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL DEFAULT '',
    account_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (account_status IN ('pending', 'approved', 'rejected')),
    roles TEXT[] NOT NULL DEFAULT ARRAY['reader']::TEXT[],
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by TEXT,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_status ON public.users (account_status);

CREATE TABLE IF NOT EXISTS public.user_preferences (
    user_email TEXT PRIMARY KEY REFERENCES public.users(email) ON DELETE CASCADE,
    preferred_state TEXT NOT NULL DEFAULT 'West Bengal',
    preferred_language TEXT NOT NULL DEFAULT 'bilingual'
        CHECK (preferred_language IN ('bilingual', 'en', 'bn')),
    default_summary_length TEXT NOT NULL DEFAULT 'standard'
        CHECK (default_summary_length IN ('brief', 'standard', 'detailed')),
    category_length_overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
    genre_priorities JSONB NOT NULL DEFAULT '{}'::jsonb,
    included_sources TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    excluded_sources TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    language TEXT NOT NULL CHECK (language IN ('en', 'bn', 'hi')),
    default_geography TEXT NOT NULL DEFAULT 'National'
        CHECK (default_geography IN ('State', 'National', 'International')),
    direct_rss_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    discovery_rss_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    direct_rss_status TEXT NOT NULL DEFAULT 'unknown',
    legal_status TEXT NOT NULL DEFAULT 'pending_review'
        CHECK (legal_status IN ('approved', 'restricted', 'inaccessible', 'rejected', 'pending_review')),
    clearance_notes TEXT,
    reviewed_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    last_checked_at TIMESTAMPTZ,
    last_error TEXT
);

INSERT INTO public.sources (id, name, language, default_geography, direct_rss_urls, discovery_rss_urls, direct_rss_status, legal_status, clearance_notes, is_active) VALUES
    ('src-the-hindu', 'The Hindu', 'en', 'National', ARRAY['https://www.thehindu.com/news/national/feeder/default.rss','https://www.thehindu.com/news/international/feeder/default.rss'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-hindustan-times', 'Hindustan Times', 'en', 'National', ARRAY['https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml','https://www.hindustantimes.com/feeds/rss/cities/kolkata-news/rssfeed.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-toi', 'The Times of India', 'en', 'National', ARRAY['https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms','https://timesofindia.indiatimes.com/rssfeeds/-2128830821.cms'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-business-standard', 'Business Standard', 'en', 'National', ARRAY['https://www.business-standard.com/rss/home_page_top_stories.rss'], ARRAY['https://news.google.com/rss/search?q=site:business-standard.com&hl=en-IN&gl=IN&ceid=IN:en'], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-sangbad-pratidin', 'Sangbad Pratidin', 'bn', 'State', ARRAY['https://www.sangbadpratidin.in/feed/'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official Bengali RSS verified (HTTP 200).', TRUE),
    ('src-uttarbanga-sambad', 'Uttarbanga Sambad', 'bn', 'State', ARRAY['https://uttarbangasambad.com/feed/'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official North Bengal RSS verified (HTTP 200).', TRUE),
    ('src-prabhat-khabar', 'Prabhat Khabar', 'hi', 'State', ARRAY['https://www.prabhatkhabar.com/feed'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.', TRUE),
    ('src-indian-express', 'The Indian Express', 'en', 'National', ARRAY['https://indianexpress.com/feed/'], ARRAY['https://news.google.com/rss/search?q=site:indianexpress.com&hl=en-IN&gl=IN&ceid=IN:en'], '403_discovery_only', 'restricted', 'Direct RSS returned HTTP 403; held for clearance.', FALSE),
    ('src-telegraph', 'The Telegraph', 'en', 'State', ARRAY['https://www.telegraphindia.com/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:telegraphindia.com&hl=en-IN&gl=IN&ceid=IN:en'], '403_discovery_only', 'restricted', 'Direct RSS returned HTTP 403; held for clearance.', FALSE),
    ('src-statesman', 'The Statesman', 'en', 'State', ARRAY['https://www.thestatesman.com/feed'], ARRAY['https://news.google.com/rss/search?q=site:thestatesman.com&hl=en-IN&gl=IN&ceid=IN:en'], '500_discovery_only', 'restricted', 'Direct RSS returned HTTP 500; discovery fallback configured.', FALSE),
    ('src-anandabazar', 'Anandabazar Patrika', 'bn', 'State', ARRAY['https://www.anandabazar.com/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:anandabazar.com&hl=bn&gl=IN&ceid=IN:bn'], '403_discovery_only', 'restricted', 'Direct RSS returned HTTP 403; held for clearance.', FALSE),
    ('src-bartaman', 'Bartaman', 'bn', 'State', ARRAY['https://bartamanpatrika.com/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:bartamanpatrika.com&hl=bn&gl=IN&ceid=IN:bn'], '404_discovery_only', 'inaccessible', 'Direct RSS returned HTTP 404.', FALSE),
    ('src-ei-samay', 'Ei Samay', 'bn', 'State', ARRAY['https://eisamay.com/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:eisamay.com&hl=bn&gl=IN&ceid=IN:bn'], '410_discovery_only', 'inaccessible', 'Direct RSS returned HTTP 410.', FALSE),
    ('src-aajkaal', 'Aajkaal', 'bn', 'State', ARRAY['https://www.aajkaal.in/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:aajkaal.in&hl=bn&gl=IN&ceid=IN:bn'], '404_discovery_only', 'inaccessible', 'Direct RSS returned HTTP 404.', FALSE),
    ('src-punjab-kesari', 'Punjab Kesari', 'hi', 'National', ARRAY['https://www.punjabkesari.in/rss.xml'], ARRAY['https://news.google.com/rss/search?q=site:punjabkesari.in&hl=hi&gl=IN&ceid=IN:hi'], '404_discovery_only', 'inaccessible', 'Hindi source (original Hindi headline + direct link ONLY). Direct RSS returned HTTP 404.', FALSE),
    ('src-abp-ananda', 'ABP Ananda', 'bn', 'State', ARRAY['https://bengali.abplive.com/news/feed','https://bengali.abplive.com/states/west-bengal/feed'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official Bengali RSS verified (HTTP 200; robots.txt Allow: /). Exempted under v2.0 broadcast-digital policy.', TRUE),
    ('src-tv9-bangla', 'TV9 Bangla', 'bn', 'State', ARRAY['https://tv9bangla.com/feed'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official Bengali RSS verified (HTTP 200).', TRUE),
    ('src-zee-24-ghanta', 'Zee 24 Ghanta', 'bn', 'State', ARRAY['https://zeenews.india.com/bengali/rss.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official Bengali RSS verified (HTTP 200).', TRUE),
    ('src-bbc-bangla', 'BBC News Bangla', 'bn', 'International', ARRAY['https://feeds.bbci.co.uk/bengali/rss.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official Bengali RSS verified (HTTP 200).', TRUE),
    ('src-economic-times', 'The Economic Times', 'en', 'National', ARRAY['https://economictimes.indiatimes.com/rssfeedstopstories.cms'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-livemint', 'LiveMint', 'en', 'National', ARRAY['https://www.livemint.com/rss/news'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-ndtv', 'NDTV', 'en', 'National', ARRAY['https://feeds.feedburner.com/ndtvnews-india-news'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-bbc-india', 'BBC News (India)', 'en', 'International', ARRAY['https://feeds.bbci.co.uk/news/world/asia/india/rss.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-al-jazeera', 'Al Jazeera', 'en', 'International', ARRAY['https://www.aljazeera.com/xml/rss/all.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Direct official RSS verified (HTTP 200).', TRUE),
    ('src-amar-ujala', 'Amar Ujala', 'hi', 'National', ARRAY['https://www.amarujala.com/rss/india-news.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.', TRUE),
    ('src-bbc-hindi', 'BBC Hindi', 'hi', 'International', ARRAY['https://feeds.bbci.co.uk/hindi/rss.xml'], ARRAY[]::TEXT[], '200_ok', 'approved', 'Hindi source: displays original Hindi headline + direct link ONLY per DPR.', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cluster_hash TEXT UNIQUE,
    headline_en TEXT NOT NULL,
    headline_bn TEXT,
    primary_genre TEXT NOT NULL,
    secondary_genres TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    geography TEXT NOT NULL DEFAULT 'National'
        CHECK (geography IN ('State', 'National', 'International')),
    state_name TEXT,
    edition_slot TEXT NOT NULL DEFAULT 'live'
        CHECK (edition_slot IN ('morning', 'evening', 'live')),
    is_breaking BOOLEAN NOT NULL DEFAULT FALSE,
    summary_en JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary_bn JSONB,
    image_url TEXT,
    image_credit TEXT,
    image_license TEXT,
    status TEXT NOT NULL DEFAULT 'published'
        CHECK (status IN ('published', 'flagged_review', 'withheld_sensitive', 'archived')),
    withheld_reason TEXT,
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stories_published_at ON public.stories (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_status_slot ON public.stories (status, edition_slot);
CREATE INDEX IF NOT EXISTS idx_stories_geography ON public.stories (geography);
CREATE INDEX IF NOT EXISTS idx_stories_primary_genre ON public.stories (primary_genre);
CREATE INDEX IF NOT EXISTS idx_stories_expires_at ON public.stories (expires_at);

CREATE TABLE IF NOT EXISTS public.story_references (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    source_name TEXT NOT NULL,
    article_url TEXT NOT NULL,
    hindi_original_headline TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (story_id, article_url)
);

CREATE INDEX IF NOT EXISTS idx_story_references_story_id ON public.story_references (story_id);

CREATE TABLE IF NOT EXISTS public.issue_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    user_email TEXT NOT NULL,
    issue_type TEXT NOT NULL CHECK (
        issue_type IN ('incorrect_facts', 'misleading_summary', 'inappropriate_image', 'broken_source_links', 'other')
    ),
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'Under Review', 'Resolved')),
    admin_remarks TEXT,
    resolved_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.ingestion_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_payload JSONB NOT NULL,
    edition_slot TEXT NOT NULL DEFAULT 'live',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_table TEXT,
    target_id TEXT,
    before_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    after_state JSONB NOT NULL DEFAULT '{}'::jsonb,
    outcome TEXT NOT NULL DEFAULT 'success',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

CREATE TABLE IF NOT EXISTS public.system_health (
    service_name TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'Healthy' CHECK (status IN ('Healthy', 'Warning', 'Critical')),
    details TEXT,
    last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
