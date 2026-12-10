# Cruxly Project & Editorial Overhaul — Complete Technical Dossier, File System, SQL DDL, Layout & Codebase

**Date:** November 17, 2026 (IST)  
**Project:** Cruxly — Bilingual News Intelligence & Broadsheet Portal (English & West Bengal Standard Bengali)  
**Stack:** Streamlit, Supabase (PostgreSQL), GitHub Actions, Python (`feedparser`, Groq `openai/gpt-oss-120b` & `20b`, Google `gemini-2.5-flash`)

---

## 1. Core Project Vision & Operational Constraints

### Editorial & Legal Charter
* **Copyright & Fair-Dealing Compliance:** Never reproduce verbatim newspaper headlines on the portal. Every published briefing must synthesize original, independent English (`headline_en`) and Bengali (`headline_bn`) broadsheet headlines based on consolidated facts, while linking cleanly to original publishers via outbound citations (`story_references`).
* **Bengali Editorial Standard:** Strictly follow **Paschimbanga Bangla Akademi** and Kolkata broadsheet standards (`মান্য চলিত রীতি`):
  * Avoid Bangladeshi regional orthography and vocabulary.
  * Never translate proper nouns, companies, or acronyms by literal dictionary meaning; transliterate phonetically.
  * Eliminate Hindi morphological calques (e.g., convert `বছরী` / `বছরীয়` to `বছর বয়সী`) and keep Bengali case suffixes inside quotation marks.
* **Content Guardrails:**
  * Deterministically exclude all astrology, horoscope, zodiac, tarot, panchang, and rashifal items across English, Bengali, and Hindi feeds.
  * Hold unverified communal violence, mob lynching, or graphic abuse reports under `status = "flagged_review"`.

### Active Operational Rules
1. **No Unsolicited Code Generation:** Do not generate code blocks in chat unless explicitly requested by the user.
2. **One File at a Time:** When code updates are requested, deliver one clean, complete file at a time.
3. **Preserve Approved UI & Infrastructure:** Do not alter the settled deep burgundy/gold landing page, Google Sign-In flow, or existing Supabase schema unless explicitly instructed.

---

## 2. GitHub Repository File System (`cruxly`)

```text
cruxly/
├── .github/
│   └── workflows/
│       └── ingest.yml               # Scheduled CI/CD workflow running `ingest-and-publish` job
├── ingestion/
│   ├── __init__.py
│   ├── sources.py                   # Registry of active EN, BN, and HI RSS feeds (`get_active_sources()`)
│   └── processor.py                 # Core pipeline: RSS fetch, astrology filter, clustering, LLM synthesis, Bengali audit, DB publish
├── scripts/
│   └── scheduled_ingest.py          # CLI entrypoint invoked by GitHub Actions calling `run_ingestion_cycle(...)`
├── views/
│   ├── __init__.py
│   ├── reader_portal.py             # Authenticated reader UI: edition tabs, genre/geo filters, bilingual/EN/BN cards, citations
│   └── admin_portal.py              # Admin/editorial desk: manual ingestion triggers, backfill, `flagged_review` moderation
├── app.py                           # Main Streamlit entrypoint: burgundy/gold landing page, Google OAuth, public front page, routing
└── requirements.txt                 # Python dependencies (streamlit, supabase, feedparser, pytz, groq, google-genai, indic-transliteration)
```

---

## 3. UI & Broadsheet Layout Blueprint

### A. Public Landing Page & Front Page (`app.py` — Settled)
```text
+--------------------------------------------------------------------------------------------------+
|  [DEEP BURGUNDY & GOLD HEADER CANVAS]                                                            |
|                                                                                                  |
|                                  [ ENLARGED CRUXLY LOGO ]                                        |
|                       "Bilingual Broadsheet Intelligence • Kolkata & Beyond"                     |
|                                                                                                  |
|                          [  G  |  Sign in with Google (Deep Navy CTA)  ]                         |
|                   Attribution Policy  •  Editorial Charter  •  Privacy Notice                    |
+--------------------------------------------------------------------------------------------------+
|  [COMPACT CREAM NEWSPRINT FRONT PAGE PREVIEW]                                                    |
|  ┌──────────────────────────────┐  ┌──────────────────────────────┐  ┌─────────────────────────┐ |
|  │ [STATE • POLITICS]           │  │ [NATIONAL • ECONOMY]         │  │ [INTERNATIONAL]         │ |
|  │ Synthesized English Title    │  │ Synthesized English Title    │  │ Synthesized Title       │ |
|  │ বাংলা সংশ্লেষিত শিরোনাম       │  │ বাংলা সংশ্লেষিত শিরোনাম       │  │ বাংলা শিরোনাম           │ |
|  │ 3–5 sentence summary...      │  │ 3–5 sentence summary...      │  │ 3–5 sentence summary... │ |
|  │ Sources: Anandabazar, Hindu  │  │ Sources: TOI, Indian Express │  │ Sources: HT, Bartaman   │ |
|  └──────────────────────────────┘  └──────────────────────────────┘  └─────────────────────────┘ |
+--------------------------------------------------------------------------------------------------+
```

### B. Authenticated Reader Portal Target Layout (`views/reader_portal.py` — Next UI Redesign)
```text
+--------------------------------------------------------------------------------------------------+
|  CRUXLY BROADSHEET   [ Live Feed ]  [ Morning Edition ]  [ Evening Edition ]  [ Saved News ]     |
|                      [ Sections & Region ▾ ]   [ Reading Mode: Bilingual / EN / BN ▾ ]  [ 🔍 ]   |
+--------------------------------------------------------------------------------------------------+
|  [EDITORIAL BRIEFING STREAM]                                                                     |
|  ┌─────────────────────────────────────────────────────────────────────────────────────────────┐ |
|  │ [GEOGRAPHY BADGE]  [PRIMARY GENRE]  •  Published Nov 16, 2026, 09:30 PM IST        [ ☆ Save ] │ |
|  │                                                                                             │ |
|  │ Synthesized Non-Verbatim English Broadsheet Headline                                        │ |
|  │ পরিমার্জিত মান্য চলিত বাংলা শিরোনাম (পশ্চিমবঙ্গ বাংলা আকাদেমি রীতি)                           │ |
|  │                                                                                             │ |
|  │ Unified 3–5 sentence objective English briefing paragraph...                                │ |
|  │ সংহত ৩–৫ বাক্যের বস্তুনিষ্ঠ বাংলা সংবাদ সংক্ষেপ...                                           │ |
|  │                                                                                             │ |
|  │ Cited Coverage:  [ The Hindu ↗ ]   [ Anandabazar Patrika ↗ ]   [ Dainik Jagran ↗ ]          │ |
|  └─────────────────────────────────────────────────────────────────────────────────────────────┘ |
+--------------------------------------------------------------------------------------------------+
```

---

## 4. Supabase PostgreSQL Database Schema (SQL DDL)

*(Note: Zero schema migrations are required for the latest `processor.py` updates; below is the complete schema structure matching all queries and constraints used across Cruxly.)*

```sql
-- 1. Approved DPR Genres Table
CREATE TABLE IF NOT EXISTS public.genres (
    id SERIAL PRIMARY KEY,
    name_en TEXT NOT NULL UNIQUE,
    name_bn TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed Default 12 DPR Genres
INSERT INTO public.genres (name_en, name_bn, is_active) VALUES
    ('Politics & Governance', 'রাজনীতি ও প্রশাসন', TRUE),
    ('Education', 'শিক্ষা', TRUE),
    ('Science & Technology', 'বিজ্ঞান ও প্রযুক্তি', TRUE),
    ('Business & Economy', 'ব্যবসা ও অর্থনীতি', TRUE),
    ('Health', 'স্বাস্থ্য', TRUE),
    ('Sports', 'খেলাধুলা', TRUE),
    ('Entertainment', 'বিনোদন', TRUE),
    ('Environment & Climate', 'পরিবেশ ও জলবায়ু', TRUE),
    ('Crime & Law', 'অপরাধ ও আইন', TRUE),
    ('Agriculture & Rural Affairs', 'কৃষি ও গ্রামীণ বিষয়', TRUE),
    ('Career & Employment', 'কর্মসংস্থান ও পেশা', TRUE),
    ('Culture & Literature', 'সংস্কৃতি ও সাহিত্য', TRUE)
ON CONFLICT (name_en) DO NOTHING;

-- 2. Consolidated Stories Table
CREATE TABLE IF NOT EXISTS public.stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    headline_en TEXT NOT NULL,
    headline_bn TEXT NOT NULL,
    primary_genre TEXT NOT NULL,
    secondary_genres JSONB NOT NULL DEFAULT '[]'::jsonb,
    geography TEXT NOT NULL DEFAULT 'National'
        CONSTRAINT stories_geography_check CHECK (geography IN ('State', 'National', 'International')),
    state_name TEXT,
    edition_slot TEXT NOT NULL DEFAULT 'live'
        CONSTRAINT stories_edition_slot_check CHECK (edition_slot IN ('morning', 'evening', 'live')),
    summary_en JSONB NOT NULL DEFAULT '{}'::jsonb,
    summary_bn JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'published'
        CONSTRAINT stories_status_check CHECK (status IN ('published', 'flagged_review', 'archived')),
    published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '90 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stories_published_at ON public.stories (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_status_slot ON public.stories (status, edition_slot);
CREATE INDEX IF NOT EXISTS idx_stories_geography ON public.stories (geography);
CREATE INDEX IF NOT EXISTS idx_stories_primary_genre ON public.stories (primary_genre);

-- 3. Outbound Newspaper Citations Table
CREATE TABLE IF NOT EXISTS public.story_references (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    source_name TEXT NOT NULL,
    article_url TEXT NOT NULL,
    hindi_original_headline TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_story_references_story_id ON public.story_references (story_id);
CREATE INDEX IF NOT EXISTS idx_story_references_article_url ON public.story_references (article_url);
CREATE INDEX IF NOT EXISTS idx_story_references_created_at ON public.story_references (created_at DESC);

-- 4. Reader Bookmarks / Saved Stories Table
CREATE TABLE IF NOT EXISTS public.saved_stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_email TEXT NOT NULL,
    story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_email, story_id)
);

-- 5. One-Time Cleanup Query (Remove Mismatched Multi-Reference Rows from Legacy Run)
DELETE FROM public.stories
WHERE id IN (
    SELECT story_id
    FROM public.story_references
    WHERE created_at >= NOW() - INTERVAL '24 hours'
    GROUP BY story_id
    HAVING COUNT(*) > 1
);
```

---

## 5. GitHub Repository Files & Codebase

*(Note: `ingestion/processor.py` below is the exact updated code from this session. `ingest.yml`, `scripts/scheduled_ingest.py`, `ingestion/sources.py`, `requirements.txt`, `app.py`, `views/reader_portal.py`, and `views/admin_portal.py` are reconstructed/reference implementations matching your repository structure—share any individual file when you wish to inspect or edit it directly.)*

### 5.1 `requirements.txt`
```text
streamlit>=1.38.0
supabase>=2.7.0
feedparser>=6.0.11
pytz>=2024.1
groq>=0.11.0
google-genai>=0.3.0
indic-transliteration>=2.3.59
```

### 5.2 `.github/workflows/ingest.yml`
```yaml
name: Cruxly Scheduled News Ingestion

on:
  schedule:
    # Morning Edition (~07:30 IST = 02:00 UTC) and Evening Edition (~20:30 IST = 15:00 UTC)
    - cron: '0 2 * * *'
    - cron: '0 15 * * *'
  workflow_dispatch:
    inputs:
      edition_slot:
        description: 'Edition slot (live, morning, evening)'
        required: false
        default: 'live'
      since_date:
        description: 'Optional YYYY-MM-DD start date in IST'
        required: false
        default: ''
      exhaustive:
        description: 'Run exhaustive backfill (true/false)'
        required: false
        default: 'false'

jobs:
  ingest-and-publish:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt

      - name: Run scheduled ingestion
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_KEY: ${{ secrets.SUPABASE_KEY }}
          GROQ_API_KEY: ${{ secrets.GROQ_API_KEY }}
          GEMINI_API_KEY: ${{ secrets.GEMINI_API_KEY }}
          EDITION_SLOT: ${{ github.event.inputs.edition_slot || 'live' }}
          SINCE_DATE: ${{ github.event.inputs.since_date || '' }}
          EXHAUSTIVE: ${{ github.event.inputs.exhaustive || 'false' }}
        run: python scripts/scheduled_ingest.py
```

### 5.3 `scripts/scheduled_ingest.py`
```python
import os
import sys
from datetime import datetime
import pytz
from supabase import create_client
from ingestion.processor import run_ingestion_cycle

IST = pytz.timezone("Asia/Kolkata")


def main() -> None:
    supabase_url = os.environ.get("SUPABASE_URL", "").strip()
    supabase_key = os.environ.get("SUPABASE_KEY", "").strip()
    groq_api_key = os.environ.get("GROQ_API_KEY", "").strip() or None
    gemini_api_key = os.environ.get("GEMINI_API_KEY", "").strip() or None

    if not supabase_url or not supabase_key:
        print("ERROR: SUPABASE_URL and SUPABASE_KEY environment variables are required.", file=sys.stderr)
        sys.exit(1)

    now_ist = datetime.now(IST)
    default_slot = "morning" if now_ist.hour < 14 else "evening"
    slot = (os.environ.get("EDITION_SLOT") or default_slot).strip().lower()
    since_date = (os.environ.get("SINCE_DATE") or "").strip() or None
    exhaustive = (os.environ.get("EXHAUSTIVE") or "false").strip().lower() in ("1", "true", "yes")

    print(
        f"[{now_ist.isoformat()}] Starting scheduled Cruxly ingestion "
        f"(slot={slot!r}, since_date={since_date!r}, exhaustive={exhaustive})..."
    )
    supabase = create_client(supabase_url, supabase_key)
    result = run_ingestion_cycle(
        supabase=supabase,
        gemini_api_key=gemini_api_key,
        groq_api_key=groq_api_key,
        edition_slot=slot,
        since_date=since_date,
        exhaustive=exhaustive,
    )
    print(result.get("message", "Ingestion completed."))


if __name__ == "__main__":
    main()
```

### 5.4 `ingestion/sources.py` (Active Registry Structure)
```python
def get_active_sources() -> list[dict]:
    """
    Returns active English, Bengali, and Hindi newspaper RSS sources.
    Each source dictionary defines:
      - id: unique slug
      - name: canonical display name for outbound citations
      - language: 'en' | 'bn' | 'hi'
      - default_geography: 'State' | 'National' | 'International'
      - rss_urls: list of RSS endpoint URLs
    """
    return [
        {
            "id": "anandabazar",
            "name": "Anandabazar Patrika",
            "language": "bn",
            "default_geography": "State",
            "rss_urls": ["https://www.anandabazar.com/rss/west-bengal.xml"],
        },
        {
            "id": "bartaman",
            "name": "Bartaman Patrika",
            "language": "bn",
            "default_geography": "State",
            "rss_urls": ["https://bartamanpatrika.com/rss.xml"],
        },
        {
            "id": "the_hindu",
            "name": "The Hindu",
            "language": "en",
            "default_geography": "National",
            "rss_urls": [
                "https://www.thehindu.com/news/national/feeder/default.rss",
                "https://www.thehindu.com/news/international/feeder/default.rss",
            ],
        },
        {
            "id": "indian_express",
            "name": "The Indian Express",
            "language": "en",
            "default_geography": "National",
            "rss_urls": ["https://indianexpress.com/section/india/feed/"],
        },
        {
            "id": "times_of_india",
            "name": "Times of India",
            "language": "en",
            "default_geography": "National",
            "rss_urls": ["https://timesofindia.indiatimes.com/rssfeedstopstories.cms"],
        },
        {
            "id": "hindustan_times",
            "name": "Hindustan Times",
            "language": "en",
            "default_geography": "National",
            "rss_urls": ["https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml"],
        },
        {
            "id": "telegraph_india",
            "name": "The Telegraph",
            "language": "en",
            "default_geography": "State",
            "rss_urls": ["https://www.telegraphindia.com/feeds/rss.jsp?id=10"],
        },
    ]
```

### 5.5 `ingestion/processor.py` (Complete Updated Pipeline)
```python
import json
import re
import time
from datetime import datetime, timedelta
from email.utils import parsedate_to_datetime
import feedparser
import pytz
from ingestion.sources import get_active_sources

try:
    from google import genai
except Exception:
    genai = None

try:
    from groq import Groq
except Exception:
    Groq = None

IST = pytz.timezone("Asia/Kolkata")
PRIMARY_MODEL = "openai/gpt-oss-120b"
BACKUP_MODEL = "openai/gpt-oss-20b"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

DEFAULT_DPR_GENRES = [
    {"name_en": "Politics & Governance", "name_bn": "রাজনীতি ও প্রশাসন"},
    {"name_en": "Education", "name_bn": "শিক্ষা"},
    {"name_en": "Science & Technology", "name_bn": "বিজ্ঞান ও প্রযুক্তি"},
    {"name_en": "Business & Economy", "name_bn": "ব্যবসা ও অর্থনীতি"},
    {"name_en": "Health", "name_bn": "স্বাস্থ্য"},
    {"name_en": "Sports", "name_bn": "খেলাধুলা"},
    {"name_en": "Entertainment", "name_bn": "বিনোদন"},
    {"name_en": "Environment & Climate", "name_bn": "পরিবেশ ও জলবায়ু"},
    {"name_en": "Crime & Law", "name_bn": "অপরাধ ও আইন"},
    {"name_en": "Agriculture & Rural Affairs", "name_bn": "কৃষি ও গ্রামীণ বিষয়"},
    {"name_en": "Career & Employment", "name_bn": "কর্মসংস্থান ও পেশা"},
    {"name_en": "Culture & Literature", "name_bn": "সংস্কৃতি ও সাহিত্য"},
]

APPROVED_GENRES = [g["name_en"] for g in DEFAULT_DPR_GENRES]
ALLOWED_GEOGRAPHIES = ("State", "National", "International")
ALLOWED_EDITION_SLOTS = ("morning", "evening", "live")

ASTROLOGY_PATTERNS = re.compile(
    r"(\bhoroscope\b|\bastrology\b|\bzodiac\b|\btarot\b|\bpanchang\b|\brashifal\b|"
    r"\baries\b|\btaurus\b|\bgemini\b|\bscorpio\b|\bsagittarius\b|\bcapricorn\b|\baquarius\b|\bpisces\b|"
    r"/astrology/|/horoscope/|/rashifal/|রাশিফল|আজকের রাশিফল|দৈনিক রাশিফল|জ্যোতিষ|পঞ্জিকা|ভাগ্যফল|"
    r"মেষ রাশি|বৃষ রাশি|মিথুন রাশি|কর্কট রাশি|সিংহ রাশি|কন্যা রাশি|তুলা রাশি|বৃশ্চিক রাশি|ধনু রাশি|মকর রাশি|কুম্ভ রাশি|মীন রাশি|"
    r"राशिफल|आज का राशिफल|ज्योतिष|पंचांग|टैरो)",
    flags=re.IGNORECASE,
)

CROSS_LANG_ENTITY_MAP: dict[str, str] = {
    "কলকাতা": "kolkata", "कोलकाता": "kolkata", "calcutta": "kolkata",
    "পশ্চিমবঙ্গ": "bengal", "বাংলা": "bengal", "बंगाल": "bengal", "west bengal": "bengal",
    "দিল্লি": "delhi", "दिल्ली": "delhi", "new delhi": "delhi",
    "মুম্বই": "mumbai", "मुंबई": "mumbai",
    "চেন্নাই": "chennai", "चेन्नई": "chennai",
    "বেঙ্গালুরু": "bengaluru", "बेंगलुरु": "bengaluru", "bangalore": "bengaluru",
    "হায়দরাবাদ": "hyderabad", "हैदराबाद": "hyderabad",
    "ভারত": "india", "भारत": "india",
    "বাংলাদেশ": "bangladesh", "बांग्लादेश": "bangladesh",
    "পাকিস্তান": "pakistan", "पाकिस्तान": "pakistan",
    "চীন": "china", "चीन": "china",
    "আমেরিকা": "usa", "মার্কিন": "usa", "अमेरिका": "usa", "united states": "usa",
    "ইজরায়েল": "israel", "ইসরায়েল": "israel", "इजरायल": "israel",
    "গাজা": "gaza", "गाजा": "gaza",
    "রোহিঙ্গা": "rohingya", "রোহিঙ্গাদের": "rohingya", "रोहिंग्या": "rohingya",
    "মায়ানমার": "myanmar", "মিয়ানমার": "myanmar", "म्यांमार": "myanmar",
    "ফিলিপাইন": "philippines", "फिलीपींस": "philippines",
    "মথুরা": "mathura", "मथुरा": "mathura",
    "ব্রিটেন": "britain", "ब्रिटेन": "britain", "ব্রেক্সিট": "brexit", "ब्रेक्सिट": "brexit",
    "যাদবপুর": "jadavpur", "সল্টলেক": "saltlake", "হাওড়া": "howrah", "শিলিগুড়ি": "siliguri",
    "দার্জিলিং": "darjeeling", "মালদা": "malda", "মুর্শিদাবাদ": "murshidabad", "বীরভূম": "birbhum",
    "নন্দীগ্রাম": "nandigram", "সন্দেশখালি": "sandeshkhali", "আরজি কর": "rgkar",
    "সুপ্রিম কোর্ট": "supremecourt", "सुप्रीम कोर्ट": "supremecourt", "supreme court": "supremecourt",
    "হাইকোর্ট": "highcourt", "हाईकोर्ट": "highcourt", "high court": "highcourt",
    "আন্তর্জাতিক আদালত": "icj", "icj": "icj",
    "নির্বাচন কমিশন": "electioncommission", "चुनाव आयोग": "electioncommission", "election commission": "electioncommission",
    "সংসদ": "parliament", "संसद": "parliament",
    "লোকসভা": "loksabha", "लोकसभा": "loksabha",
    "বিধানসভা": "assembly", "विधानसभा": "assembly",
    "নবান্ন": "nabanna", "রাজভবন": "rajbhavan",
    "পুলিশ": "police", "पुलिस": "police",
    "সিবিআই": "cbi", "ইডি": "ed", "এনআইএ": "nia",
    "এসআইআর": "sir", "ভোটার": "voter", "আধার": "aadhaar", "आधार": "aadhaar",
    "রেল": "railway", "रेलवे": "railway", "মেট্রো": "metro", "বিমান": "flight",
    "আরবিআই": "rbi", "সেবি": "sebi", "ইসরো": "isro", "নাসা": "nasa",
    "মোদী": "modi", "মোদি": "modi", "मोदी": "modi",
    "মমতা": "mamata", "ममता": "mamata",
    "অভিষেক": "abhishek", "শুভেন্দু": "suvendu",
    "অমিত শাহ": "amitshah", "রাহুল": "rahul", "ট্রাম্প": "trump",
    "তৃণমূল": "tmc", "বিজেপি": "bjp", "কংগ্রেস": "congress", "সিপিএম": "cpim",
    "দূষণ": "pollution", "প্রদূষণ": "pollution", "प्रदूषण": "pollution",
    "ঘূর্ণিঝড়": "cyclone", "বৃষ্টি": "rain", "বন্যা": "flood", "ভূমিকম্প": "earthquake",
    "দুর্ঘটনা": "accident", "অগ্নিকাণ্ড": "fire", "বিস্ফোরণ": "blast",
    "গ্রেফতার": "arrest", "খুন": "murder", "ধর্ষণ": "rape",
    "পরীক্ষা": "exam", "নিয়োগ": "recruitment", "ধর্মঘট": "strike",
    "ক্রিকেট": "cricket", "ফুটবল": "football", "আইপিএল": "ipl", "মোহনবাগান": "mohunbagan", "ইস্টবেঙ্গল": "eastbengal",
}

BN_TO_ASCII_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯०१२३४५६७८९", "01234567890123456789")


def _is_astrology_item(title: str, snippet: str = "", url: str = "") -> bool:
    return bool(ASTROLOGY_PATTERNS.search(f"{title} {snippet} {url}"))


def fetch_approved_genres(supabase) -> list[dict]:
    try:
        res = supabase.table("genres").select("id, name_en, name_bn, is_active").eq("is_active", True).order("id").execute()
        if res.data:
            return res.data
    except Exception:
        pass
    return [{"id": i + 1, "name_en": g["name_en"], "name_bn": g["name_bn"], "is_active": True} for i, g in enumerate(DEFAULT_DPR_GENRES)]


def _clean_text(raw: str) -> str:
    text = re.sub(r"<[^>]+>", " ", raw or "")
    text = re.sub(r"Read more at:\s*https?://\S+.*$", "", text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"(?:Also Read|Read Also|Watch|Live Updates)\s*:.*$", "", text, flags=re.IGNORECASE | re.DOTALL)
    text = re.sub(r"https?://\S+", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return re.sub(
        r"\s+[\-\u2013\u2014]\s+(?:Anandabazar Patrika|Bartaman|Aajkaal|Sangbad Pratidin|Ei Samay|The Telegraph|The Hindu|The Indian Express|Times of India|Hindustan Times|NDTV).*$",
        "", text, flags=re.IGNORECASE,
    ).strip()


def _normalize_publisher_key(source_name: str) -> str:
    clean = re.sub(
        r"\s*[-–—|:]\s*(kolkata|delhi|mumbai|national|bengal|editorial|opinion|live|states|cities).*$",
        "", (source_name or "").strip(), flags=re.IGNORECASE,
    )
    return clean.strip().lower()


def _parse_entry_datetime_ist(entry) -> datetime | None:
    if getattr(entry, "published_parsed", None):
        try:
            return datetime.fromtimestamp(time.mktime(entry.published_parsed), tz=pytz.UTC).astimezone(IST)
        except Exception:
            pass
    raw_date = entry.get("published") or entry.get("updated") or ""
    if raw_date:
        try:
            dt = parsedate_to_datetime(raw_date)
            if dt.tzinfo is None:
                dt = pytz.UTC.localize(dt)
            return dt.astimezone(IST)
        except Exception:
            pass
    return None


def _resolve_cluster_published_at(cluster: list[dict], now_ist: datetime) -> str:
    valid_dts = [min(item["published_dt"], now_ist) for item in cluster if isinstance(item.get("published_dt"), datetime)]
    return min(valid_dts).isoformat() if valid_dts else now_ist.isoformat()


def _extract_named_entities(cluster: list[dict]) -> tuple[list[str], list[str]]:
    acronyms, proper_nouns = set(), set()
    ignore_caps = {"THE", "AND", "FOR", "WITH", "FROM", "INTO", "OVER", "AFTER", "AMID", "SAYS", "NEW", "WILL", "HOW", "WHY", "WHAT", "PM", "CM", "BJP", "TMC"}
    for item in cluster:
        if item.get("language") != "en":
            continue
        title = item.get("title") or ""
        for acr in re.findall(r"\b[A-Z]{2,6}\b", title):
            if acr not in ignore_caps:
                acronyms.add(acr)
        for match in re.findall(r"\b(?:[A-Z][a-z]{2,}\s+){1,3}[A-Z][a-z]{2,}\b", title):
            proper_nouns.add(match.strip())
    return sorted(acronyms), sorted(proper_nouns)


def _apply_universal_bengali_morphology(text: str) -> str:
    if not text:
        return text
    bn_nums = "এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|এগারো|বারো|তেরো|চোদ্দ|পনেরো|ষোলো|সতেরো|আঠারো|উনিশ|বিশ|একুশ|বাইশ|তেইশ|চব্বিশ|পঁচিশ|ছাব্বিশ|সাতাশ|আঠাশ|ঊনত্রিশ|ত্রিশ|পঁয়ত্রিশ|চল্লিশ|পঁয়তাল্লিশ|পঞ্চাশ|ষাট|সত্তর|আশি|নব্বই"
    text = re.sub(rf"([০-৯0-9]+|{bn_nums})[\s\-\u2010-\u2015]*বছরীয়?[াীের]*", r"\1 বছর বয়সী", text)
    text = re.sub(r"([‘’'\"])([েয়কেতর])", r"\2\1", text)
    return re.sub(r"\s+", " ", text).strip()


def _extract_json_object(raw_text: str) -> dict:
    cleaned = re.sub(r"^```json|```$", "", (raw_text or "").strip()).strip()
    match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
    if not match:
        raise ValueError("No JSON object found in model output")
    return json.loads(match.group(0))


def _normalize_geography(raw_geo: str | None, fallback: str = "National") -> str:
    val = (raw_geo or "").strip().lower()
    if any(k in val for k in ("state", "bengal", "kolkata", "regional", "provincial", "maharashtra", "delhi", "tamil", "kerala", "karnataka", "odisha", "bihar", "assam", "punjab", "rajasthan", "gujarat", "uttar")):
        return "State"
    if any(k in val for k in ("internat", "world", "global", "foreign", "usa", "uk", "china", "un", "asean", "gaza", "myanmar", "europe", "russia", "uae", "emirates")):
        return "International"
    if any(k in val for k in ("national", "india", "domestic", "central")):
        return "National"
    fb_clean = (fallback or "").strip().title()
    return fb_clean if fb_clean in ALLOWED_GEOGRAPHIES else "National"


def _normalize_genre(raw_genre: str | None, allowed_names: list[str] | None = None) -> str:
    valid_genres = allowed_names or APPROVED_GENRES
    cleaned = (raw_genre or "").strip()
    for allowed in valid_genres:
        if cleaned.lower() == allowed.lower():
            return allowed
    low = cleaned.lower()
    mapped = "Politics & Governance"
    if any(w in low for w in ("educat", "school", "college", "university", "exam", "student", "ugc", "jee", "neet")):
        mapped = "Education"
    elif any(w in low for w in ("scien", "tech", "space", "isro", "ai", "cyber", "digital", "software")):
        mapped = "Science & Technology"
    elif any(w in low for w in ("busin", "econom", "market", "bank", "finance", "trade", "tax", "rbi", "gdp")):
        mapped = "Business & Economy"
    elif any(w in low for w in ("health", "medic", "hospital", "disease", "doctor", "who", "respiratory")):
        mapped = "Health"
    elif any(w in low for w in ("sport", "cricket", "football", "olympic", "match", "tournament")):
        mapped = "Sports"
    elif any(w in low for w in ("entertain", "film", "cinema", "movie", "music", "actor")):
        mapped = "Entertainment"
    elif any(w in low for w in ("environ", "climat", "weather", "cyclone", "flood", "rain", "pollution", "imd")):
        mapped = "Environment & Climate"
    elif any(w in low for w in ("crime", "law", "court", "police", "arrest", "supreme court", "high court", "blast")):
        mapped = "Crime & Law"
    elif any(w in low for w in ("agricult", "farm", "rural", "crop", "monsoon", "kisan")):
        mapped = "Agriculture & Rural Affairs"
    elif any(w in low for w in ("career", "employ", "job", "recruit", "hiring", "vacancy")):
        mapped = "Career & Employment"
    elif any(w in low for w in ("cultur", "literat", "book", "festival", "heritage", "art")):
        mapped = "Culture & Literature"
    return mapped if mapped in valid_genres else (valid_genres[0] if valid_genres else "Politics & Governance")


def _normalize_secondary_genres(raw_list: list | None, primary: str, allowed_names: list[str]) -> list[str]:
    if not isinstance(raw_list, list):
        return []
    result: list[str] = []
    for item in raw_list:
        g = _normalize_genre(str(item), allowed_names)
        if g != primary and g not in result:
            result.append(g)
    return result[:2]


def _detect_sensitive_status(headline_en: str, in_brief_en: str, is_sensitive_flag: bool = False) -> str:
    if is_sensitive_flag:
        return "flagged_review"
    combined = f"{headline_en} {in_brief_en}".lower()
    if any(re.search(p, combined) for p in (r"\bcommunal riot\b", r"\bmob lynch", r"\bsexual assault of minor\b", r"\bminor raped\b")):
        return "flagged_review"
    return "published"


def _has_bengali_script(text: str) -> bool:
    return bool(re.search(r"[\u0980-\u09FF]{4,}", text or ""))


def _is_verbatim_copy(candidate: str, source_titles: list[str]) -> bool:
    """Rejects exact copies and light paraphrases (>= 50% content-word overlap with any source title)."""
    ignore = {"the", "and", "for", "with", "from", "into", "over", "after", "amid", "says", "new", "will", "two", "key"}
    cand_words = [w for w in re.findall(r"[a-z0-9]+", (candidate or "").lower()) if w not in ignore and len(w) > 2]
    if len(cand_words) < 3:
        return True
    cand_set = set(cand_words)
    for src in source_titles:
        src_words = [w for w in re.findall(r"[a-z0-9]+", (src or "").lower()) if w not in ignore and len(w) > 2]
        if not src_words:
            continue
        src_set = set(src_words)
        if cand_words == src_words:
            return True
        overlap_ratio = len(cand_set & src_set) / max(1, min(len(cand_set), len(src_set)))
        if overlap_ratio >= 0.50:
            return True
    return False


def _build_non_verbatim_fallback_headline(primary: dict, genre: str, geo: str) -> str:
    acronyms, proper_nouns = _extract_named_entities([primary])
    subject = proper_nouns[0] if proper_nouns else (acronyms[0] if acronyms else geo)
    return f"{genre} Briefing: Key Developments Involving {subject}"


def _get_existing_urls_and_headlines(supabase) -> tuple[set[str], set[str]]:
    existing_urls, existing_headlines = set(), set()
    cutoff_iso = (datetime.now(IST) - timedelta(days=7)).isoformat()
    try:
        refs_res = supabase.table("story_references").select("article_url").gte("created_at", cutoff_iso).execute()
        for row in refs_res.data or []:
            if row.get("article_url"):
                existing_urls.add(row["article_url"].strip())
    except Exception:
        pass
    try:
        stories_res = supabase.table("stories").select("headline_en").gte("published_at", cutoff_iso).execute()
        for row in stories_res.data or []:
            if row.get("headline_en"):
                existing_headlines.add(re.sub(r"[^a-z0-9]+", " ", row["headline_en"].lower()).strip())
    except Exception:
        pass
    return existing_urls, existing_headlines


def fetch_rss_items(max_per_feed: int = 10, since_dt_ist: datetime | None = None) -> tuple[list[dict], int]:
    collected, astrology_skipped = [], 0
    for source in get_active_sources():
        for rss_url in source.get("rss_urls", []):
            try:
                parsed = feedparser.parse(rss_url, agent=USER_AGENT)
                for entry in parsed.entries[:max_per_feed]:
                    title = _clean_text(entry.get("title", ""))
                    link = (entry.get("link") or "").strip()
                    snippet = _clean_text(entry.get("summary") or entry.get("description") or "")[:500]
                    if not title or not link:
                        continue
                    if _is_astrology_item(title, snippet, link):
                        astrology_skipped += 1
                        continue
                    entry_dt = _parse_entry_datetime_ist(entry)
                    if since_dt_ist is not None and entry_dt is not None and entry_dt < since_dt_ist:
                        continue
                    collected.append({
                        "source_id": source["id"],
                        "source_name": source["name"],
                        "publisher_key": _normalize_publisher_key(source["name"]),
                        "language": source["language"],
                        "geography": _normalize_geography(source.get("default_geography"), "National"),
                        "title": title,
                        "snippet": snippet,
                        "url": link,
                        "published": entry_dt.isoformat() if entry_dt else entry.get("published", ""),
                        "published_dt": entry_dt,
                    })
            except Exception:
                continue
    return collected, astrology_skipped


def cluster_items(items: list[dict], max_clusters: int | None = 20) -> list[list[dict]]:
    """
    Strictly clusters only reports covering the exact same news event across distinct newspapers.
    Requires >= 3 specific event/entity token matches (excluding generic political/news words)
    and Jaccard similarity >= 0.25 within a 24-hour window.
    """
    clusters: list[list[dict]] = []
    generic_tokens = {
        "the", "and", "for", "with", "from", "that", "this", "into", "over", "after", "amid", "says", "said",
        "new", "india", "indian", "news", "will", "credit", "card", "bank", "report", "reports", "state",
        "govt", "government", "more", "case", "court", "year", "years", "people", "during", "against",
        "minister", "chief", "prime", "leader", "leaders", "party", "meet", "meeting", "summit", "talks",
        "day", "days", "two", "three", "today", "ahead", "key", "amid", "modi", "mamata", "bjp", "tmc",
        "congress", "delhi", "kolkata", "bengal", "police", "high", "supreme",
        "এবং", "করে", "হয়েছে", "থেকে", "জন্য", "নিয়ে", "বলেছেন", "রাজ্য", "খবর", "আরও", "আজ", "দুই", "বৈঠক",
    }

    def tokenize(text: str) -> set[str]:
        normalized = text.translate(BN_TO_ASCII_DIGITS).lower()
        for phrase, canon in CROSS_LANG_ENTITY_MAP.items():
            if phrase in normalized:
                normalized = normalized.replace(phrase, f" {canon} ")
        specific_tokens: set[str] = set()
        for w in re.findall(r"[a-zA-Z]{3,}", normalized) + re.findall(r"[\u0980-\u09FF\u0900-\u097F]{2,}", normalized):
            mapped = CROSS_LANG_ENTITY_MAP.get(w, w)
            if mapped not in generic_tokens and w not in generic_tokens:
                specific_tokens.add(mapped)
        for num in re.findall(r"\b\d{2,}\b", normalized):
            specific_tokens.add(f"num_{num}")
        return specific_tokens

    item_tokens = [tokenize(it["title"]) for it in items]

    for idx, item in enumerate(items):
        tokens = item_tokens[idx]
        item_pub_key = item.get("publisher_key") or _normalize_publisher_key(item["source_name"])
        item_dt = item.get("published_dt")
        placed = False

        if len(tokens) >= 2:
            for cluster in clusters:
                if item_pub_key in {c.get("publisher_key") or _normalize_publisher_key(c["source_name"]) for c in cluster}:
                    continue
                cluster_dts = [c["published_dt"] for c in cluster if isinstance(c.get("published_dt"), datetime)]
                if isinstance(item_dt, datetime) and cluster_dts and abs((item_dt - cluster_dts[0]).total_seconds()) > 24 * 3600:
                    continue
                anchor_tokens = cluster[0]["_tokens"]
                overlap = tokens & anchor_tokens
                jaccard = len(overlap) / max(1, len(tokens | anchor_tokens))
                if len(overlap) >= 3 and jaccard >= 0.25:
                    item["_tokens"] = tokens
                    cluster.append(item)
                    placed = True
                    break

        if not placed:
            item["_tokens"] = tokens
            clusters.append([item])

    for cluster in clusters:
        for member in cluster:
            member.pop("_tokens", None)

    bn_clusters = sorted([c for c in clusters if any(it["language"] == "bn" for it in c)], key=len, reverse=True)
    other_clusters = sorted([c for c in clusters if not any(it["language"] == "bn" for it in c)], key=len, reverse=True)

    if max_clusters is None:
        merged: list[list[dict]] = []
        for i in range(max(len(bn_clusters), len(other_clusters))):
            if i < len(bn_clusters):
                merged.append(bn_clusters[i])
            if i < len(other_clusters):
                merged.append(other_clusters[i])
        return merged

    bn_quota = min(len(bn_clusters), max_clusters // 2)
    selected = bn_clusters[:bn_quota] + other_clusters[: max_clusters - bn_quota]
    if len(selected) < max_clusters:
        selected.extend(bn_clusters[bn_quota : bn_quota + (max_clusters - len(selected))])
    return selected[:max_clusters]


def _build_synthesis_prompt(cluster: list[dict], valid_genres: list[str]) -> str:
    has_bn_source = any(it["language"] == "bn" for it in cluster)
    acronyms, proper_nouns = _extract_named_entities(cluster)
    source_notes = "\n".join(
        f"[{i}] {it['source_name']} ({it['language']}): {it['title']} — {it['snippet']}"
        for i, it in enumerate(cluster)
    )
    bn_guidance = (
        "Original Bengali newspaper notes are provided above—synthesize directly from the authentic Bengali reporting rather than translating from English."
        if has_bn_source
        else "Write natural, idiomatic West Bengal / Kolkata standard Bengali (পশ্চিমবঙ্গ বাংলা আকাদেমি ও কলকাতার সংবাদপত্রের মান্য চলিত রীতি), NOT Bangladeshi orthography and NOT literal English/Hindi calques."
    )
    entity_lock = (
        f"Detected Source Acronyms: {acronyms} (transliterate letter-by-letter accurately into Bengali). "
        f"Detected Proper Nouns: {proper_nouns} (NEVER translate proper nouns/companies/places by dictionary meaning; transliterate using standard Indian Bengali spelling)."
        if (acronyms or proper_nouns) else ""
    )
    return (
        "You are a senior copy editor at a major Kolkata broadsheet. Synthesize the primary news event from the numbered notes below "
        "into an original, objective abridged report in BOTH English and standard Bengali (বাংলা লিপি).\n"
        "CRITICAL EDITORIAL & COPYRIGHT PRINCIPLES:\n"
        "1. STRICT EVENT COHERENCE: Focus ONLY on the event in Source [0]. Include other numbered sources in 'used_source_indices' ONLY if they describe the EXACT SAME real-world event. Discard any unrelated source.\n"
        "2. ORIGINAL HEADLINE REWRITING (MANDATORY): Both 'headline_en' and 'headline_bn' MUST be newly composed analytical broadsheet headlines using fresh phrasing and sentence structure. NEVER copy, echo, or keep the same word sequence as any source headline.\n"
        f"3. {bn_guidance}\n4. {entity_lock}\n"
        "5. Use West Bengal / Kolkata Bengali standard vocabulary and place orthography (Paschimbanga Bangla Akademi standard), never Hindi calques ('বছর বয়সী', never 'বছরী'/'বছরীয়') and never Bangladeshi spellings.\n"
        "6. Preserve exact subject-object grammatical agency.\n"
        "7. 'geography' MUST be one of: [\"State\", \"National\", \"International\"]. If \"State\", set 'state_name' to the Indian state name; else null.\n"
        f"8. 'primary_genre' MUST be one of: {json.dumps(valid_genres)}.\n"
        "9. Set 'is_sensitive' true ONLY for unverified communal violence, graphic abuse of minors, or public-order rumors; else false.\n"
        "10. Write a single cohesive paragraph for 'in_brief_en' (3-5 sentences) and 'in_brief_bn' (3-5 sentences). Do NOT append '(Corroborated across...)'.\n\n"
        "Respond ONLY with a raw JSON object containing EXACTLY: "
        '"used_source_indices" (array of integer indices starting with 0), "headline_en", "headline_bn", '
        '"primary_genre", "secondary_genres" (0-2 items), "geography", "state_name", "is_sensitive", "in_brief_en", "in_brief_bn".\n\n'
        f"Numbered Source Notes:\n{source_notes}"
    )


def _rewrite_headline_strict(g_client, headline_en: str, in_brief_en: str, source_titles: list[str]) -> str:
    """Forces a fresh, non-verbatim analytical headline if the initial output echoed a source title."""
    try:
        resp = g_client.chat.completions.create(
            model=PRIMARY_MODEL,
            messages=[
                {"role": "system", "content": "Rewrite the headline into an original, formal broadsheet title using completely different wording from the forbidden headlines. Return ONLY the new headline text."},
                {"role": "user", "content": f"Forbidden Source Headlines: {source_titles}\nSummary: {in_brief_en}\nNew Original Headline (max 14 words):"},
            ],
            reasoning_effort="low", temperature=0.4, max_tokens=128,
        )
        rewritten = re.sub(r'^["\']|["\']$', "", (resp.choices[0].message.content or "").strip())
        if rewritten and not _is_verbatim_copy(rewritten, source_titles):
            return rewritten
    except Exception:
        pass
    return ""


def _automated_bengali_copy_edit(g_client, cluster: list[dict], headline_en: str, headline_bn: str, in_brief_en: str, in_brief_bn: str) -> tuple[str, str]:
    acronyms, proper_nouns = _extract_named_entities(cluster)
    source_notes = "\n".join(f"- [{it['source_name']} ({it['language']})]: {it['title']}" for it in cluster)
    audit_prompt = (
        "You are the Chief Bengali Sub-Editor in Kolkata (Paschimbanga Bangla Akademi standard). Audit and fix ANY defect in:\n"
        f"1. Proper Noun & Acronym Integrity — Acronyms: {acronyms}, Proper Nouns: {proper_nouns}.\n"
        "2. Original Headline Check — Ensure 'headline_bn' is original and not a verbatim copy of any Bengali source title.\n"
        "3. West Bengal Press Standard — Kolkata newspaper orthography, no Bangladeshi spellings, no Hindi calques ('বছরী'/'বছরীয়').\n"
        "4. Grammatical Agency — Match English source subject/object accurately.\n\n"
        f"Sources:\n{source_notes}\nEnglish Headline: {headline_en}\nEnglish Summary: {in_brief_en}\n"
        f"Draft Bengali Headline: {headline_bn}\nDraft Bengali Summary: {in_brief_bn}\n\n"
        'Respond ONLY with raw JSON: {"headline_bn": "...", "in_brief_bn": "..."}.'
    )
    try:
        resp = g_client.chat.completions.create(
            model=PRIMARY_MODEL,
            messages=[
                {"role": "system", "content": "You are the Chief Bengali Sub-Editor in Kolkata. Return strictly valid JSON."},
                {"role": "user", "content": audit_prompt},
            ],
            reasoning_effort="low", temperature=0.1, max_tokens=2048,
        )
        edited = _extract_json_object(resp.choices[0].message.content or "")
        new_h_bn = (edited.get("headline_bn") or headline_bn).strip()
        new_b_bn = (edited.get("in_brief_bn") or in_brief_bn).strip()
        if _has_bengali_script(new_h_bn) and _has_bengali_script(new_b_bn):
            return new_h_bn, new_b_bn
    except Exception:
        pass
    return headline_bn, in_brief_bn


def synthesize_cluster(cluster: list[dict], gemini_api_key: str | None = None, groq_api_key: str | None = None, valid_genres: list[str] | None = None) -> tuple[dict, str | None]:
    active_genres = valid_genres or APPROVED_GENRES
    primary = cluster[0]
    fallback_geo = _normalize_geography(primary.get("geography"), "National")
    prompt = _build_synthesis_prompt(cluster, active_genres)
    llm_error = None

    def _finalize_parsed(parsed: dict, g_client=None) -> dict:
        raw_indices = parsed.get("used_source_indices")
        verified_cluster = [cluster[0]]
        if isinstance(raw_indices, list):
            for idx in raw_indices:
                if isinstance(idx, int) and 0 < idx < len(cluster) and cluster[idx] not in verified_cluster:
                    verified_cluster.append(cluster[idx])

        source_titles = [item["title"] for item in verified_cluster]
        source_names = sorted({item["source_name"] for item in verified_cluster})

        geo = _normalize_geography(parsed.get("geography"), fallback_geo)
        if geo not in ALLOWED_GEOGRAPHIES:
            geo = "National"
        genre = _normalize_genre(parsed.get("primary_genre"), active_genres)
        sec_genres = _normalize_secondary_genres(parsed.get("secondary_genres"), genre, active_genres)
        state_val = ((parsed.get("state_name") or "").strip() or "West Bengal") if geo == "State" else None

        in_brief_en = (parsed.get("in_brief_en") or primary["snippet"] or primary["title"]).strip()
        raw_h_en = (parsed.get("headline_en") or "").strip()
        if not raw_h_en or _is_verbatim_copy(raw_h_en, source_titles):
            rewritten = _rewrite_headline_strict(g_client, raw_h_en, in_brief_en, source_titles) if g_client is not None else ""
            headline_en = rewritten or _build_non_verbatim_fallback_headline(primary, genre, geo)
        else:
            headline_en = raw_h_en

        headline_bn = (parsed.get("headline_bn") or "").strip()
        in_brief_bn = (parsed.get("in_brief_bn") or "").strip()

        if g_client is not None and _has_bengali_script(headline_bn):
            headline_bn, in_brief_bn = _automated_bengali_copy_edit(g_client, verified_cluster, headline_en, headline_bn, in_brief_en, in_brief_bn)

        headline_bn = _apply_universal_bengali_morphology(headline_bn)
        in_brief_bn = _apply_universal_bengali_morphology(in_brief_bn)

        if not _has_bengali_script(headline_bn) or headline_bn.strip() in source_titles:
            headline_bn = f"{genre} সংবাদ সংক্ষেপ ({', '.join(source_names)})"
        if not _has_bengali_script(in_brief_bn):
            in_brief_bn = f"সূত্র: {', '.join(source_names)} — {headline_en}"

        return {
            "verified_cluster": verified_cluster,
            "headline_en": headline_en,
            "headline_bn": headline_bn,
            "primary_genre": genre,
            "secondary_genres": sec_genres,
            "geography": geo,
            "state_name": state_val,
            "status": _detect_sensitive_status(headline_en, in_brief_en, bool(parsed.get("is_sensitive", False))),
            "summary_en": {"in_brief": in_brief_en, "sources": source_names},
            "summary_bn": {"headline_bn": headline_bn, "in_brief": in_brief_bn},
        }

    if groq_api_key and Groq is not None:
        g_client = Groq(api_key=groq_api_key.strip(), max_retries=1)
        for model_id in (PRIMARY_MODEL, BACKUP_MODEL):
            try:
                chat_resp = g_client.chat.completions.create(
                    model=model_id,
                    messages=[
                        {"role": "system", "content": "You are a senior copy editor at a Kolkata broadsheet following Paschimbanga Bangla Akademi standards. Output valid JSON only. Always generate original, non-verbatim editorial headlines."},
                        {"role": "user", "content": prompt},
                    ],
                    reasoning_effort="low", temperature=0.3, max_tokens=4096,
                )
                parsed = _extract_json_object(chat_resp.choices[0].message.content or "")
                return _finalize_parsed(parsed, g_client=(g_client if model_id == PRIMARY_MODEL else None)), None
            except Exception as g_exc:
                llm_error = f"Groq ({model_id}) error: {g_exc}"

    if gemini_api_key and genai is not None:
        try:
            client = genai.Client(api_key=gemini_api_key.strip())
            resp = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
            return _finalize_parsed(_extract_json_object(resp.text or "")), None
        except Exception as gem_exc:
            llm_error = f"Gemini API error: {gem_exc}"

    safe_geo = fallback_geo if fallback_geo in ALLOWED_GEOGRAPHIES else "National"
    safe_genre = _normalize_genre(primary["title"], active_genres)
    non_verbatim_en = _build_non_verbatim_fallback_headline(primary, safe_genre, safe_geo)
    combined_brief = primary["snippet"] or non_verbatim_en
    single_source = [primary["source_name"]]
    bn_fallback_title = f"{safe_genre} সংবাদ সংক্ষেপ ({primary['source_name']})"
    return (
        {
            "verified_cluster": [primary],
            "headline_en": non_verbatim_en,
            "headline_bn": bn_fallback_title,
            "primary_genre": safe_genre,
            "secondary_genres": [],
            "geography": safe_geo,
            "state_name": "West Bengal" if safe_geo == "State" else None,
            "status": _detect_sensitive_status(non_verbatim_en, combined_brief, False),
            "summary_en": {"in_brief": combined_brief, "sources": single_source},
            "summary_bn": {"headline_bn": bn_fallback_title, "in_brief": f"সূত্র: {primary['source_name']} — {non_verbatim_en}"},
        },
        llm_error,
    )


def run_ingestion_cycle(
    supabase,
    gemini_api_key: str | None = None,
    groq_api_key: str | None = None,
    edition_slot: str = "live",
    since_date: str | None = None,
    exhaustive: bool = False,
) -> dict:
    slot = edition_slot if edition_slot in ALLOWED_EDITION_SLOTS else "live"
    since_dt_ist: datetime | None = None
    if since_date:
        try:
            since_dt_ist = IST.localize(datetime.strptime(since_date.strip()[:10], "%Y-%m-%d"))
        except Exception:
            since_dt_ist = None

    per_feed_limit = 25 if (exhaustive or since_dt_ist is not None) else 10
    raw_items, astrology_skipped = fetch_rss_items(max_per_feed=per_feed_limit, since_dt_ist=since_dt_ist)
    fetched_count = len(raw_items)
    if not raw_items:
        return {"fetched": 0, "published": 0, "message": f"No non-astrology RSS entries reachable (excluded {astrology_skipped} astrology/horoscope items)."}

    bn_fetched = sum(1 for it in raw_items if it["language"] == "bn")
    valid_genre_names = [g["name_en"] for g in fetch_approved_genres(supabase)]
    existing_urls, existing_headlines = _get_existing_urls_and_headlines(supabase)

    fresh_items = [it for it in raw_items if it["url"] not in existing_urls]
    if not fresh_items:
        raw_items.clear()
        return {
            "fetched": fetched_count,
            "published": 0,
            "message": f"Fetched {fetched_count} RSS items ({bn_fetched} Bengali, excluded {astrology_skipped} astrology items); all were already published in recent cycles.",
        }

    cluster_cap = None if (exhaustive or since_dt_ist is not None) else 25
    clusters = cluster_items(fresh_items, max_clusters=cluster_cap)

    published_count = bn_published = multi_source_count = flagged_count = skipped_dups = 0
    errors: list[str] = []
    now_ist = datetime.now(IST)
    expires_ist_iso = (now_ist + timedelta(days=90)).isoformat()

    for idx, cluster in enumerate(clusters):
        norm_primary = re.sub(r"[^a-z0-9\u0980-\u09FF]+", " ", cluster[0]["title"].lower()).strip()
        if norm_primary in existing_headlines:
            skipped_dups += 1
            continue

        synthesized, llm_err = synthesize_cluster(cluster, gemini_api_key=gemini_api_key, groq_api_key=groq_api_key, valid_genres=valid_genre_names)
        if llm_err and llm_err not in errors:
            errors.append(llm_err)

        verified_cluster = synthesized.get("verified_cluster") or [cluster[0]]
        norm_synth = re.sub(r"[^a-z0-9]+", " ", synthesized["headline_en"].lower()).strip()
        if norm_synth in existing_headlines:
            skipped_dups += 1
            continue

        safe_geography = synthesized["geography"] if synthesized["geography"] in ALLOWED_GEOGRAPHIES else "National"
        story_status = synthesized.get("status", "published")
        story_payload = {
            "headline_en": synthesized["headline_en"],
            "headline_bn": synthesized["headline_bn"],
            "primary_genre": synthesized["primary_genre"],
            "secondary_genres": synthesized["secondary_genres"],
            "geography": safe_geography,
            "state_name": synthesized["state_name"] if safe_geography == "State" else None,
            "edition_slot": slot,
            "summary_en": synthesized["summary_en"],
            "summary_bn": synthesized["summary_bn"],
            "status": story_status,
            "published_at": _resolve_cluster_published_at(verified_cluster, now_ist),
            "expires_at": expires_ist_iso,
        }
        try:
            insert_res = supabase.table("stories").insert(story_payload).execute()
            if insert_res.data:
                story_id = insert_res.data[0]["id"]
                existing_headlines.add(norm_synth)
                if len(verified_cluster) >= 2:
                    multi_source_count += 1
                if story_status == "flagged_review":
                    flagged_count += 1
                if any(it["language"] == "bn" for it in verified_cluster):
                    bn_published += 1
                refs = [
                    {
                        "story_id": story_id,
                        "source_name": item["source_name"],
                        "article_url": item["url"],
                        "hindi_original_headline": item["title"] if item["language"] == "hi" else None,
                    }
                    for item in verified_cluster
                ]
                try:
                    supabase.table("story_references").insert(refs).execute()
                except Exception as ref_exc:
                    errors.append(f"Reference insert error: {ref_exc}")
                published_count += 1
        except Exception as ins_exc:
            errors.append(str(ins_exc))
            continue

        if cluster_cap is None and idx < len(clusters) - 1:
            time.sleep(0.6)

    raw_items.clear()
    fresh_items.clear()
    clusters.clear()

    diag_suffix = f" (Diagnostic: {errors[0]})" if errors else ""
    flag_note = f", {flagged_count} held for sensitive review" if flagged_count else ""
    mode_label = f"EXHAUSTIVE BACKFILL FROM {since_date}" if since_date else f"{slot.upper()} EDITION"
    return {
        "fetched": fetched_count,
        "published": published_count,
        "message": (
            f"[{mode_label}] Fetched {fetched_count} RSS items ({bn_fetched} Bengali, excluded {astrology_skipped} astrology items), "
            f"skipped {skipped_dups} duplicates, and published {published_count} consolidated briefings "
            f"({multi_source_count} multi-newspaper corroborated, {bn_published} citing Bengali dailies{flag_note}).{diag_suffix}"
        ),
    }
```

### 5.6 Frontend Views Reference Outline (`app.py`, `views/reader_portal.py`, `views/admin_portal.py`)
*(Paste your exact current `views/reader_portal.py` or `app.py` whenever you want to apply a targeted 1-file edit without overwriting existing approved UI components.)*

* **`app.py`**: Initializes Supabase client from `st.secrets`, injects deep burgundy (`#4A0E1C`) and antique gold (`#D4AF37`) CSS theme, renders the enlarged Cruxly masthead and deep-navy Google OAuth button (`supabase.auth.sign_in_with_oauth({"provider": "google"})`), displays a compact cream newsprint preview of the latest published stories for logged-out visitors, and routes authenticated users to `render_reader_portal(...)` or `render_admin_portal(...)`.
* **`views/reader_portal.py`**: Queries `public.stories` (`status = 'published'`) joined with `public.story_references`, renders edition tabs (`Live Feed`, `Morning Edition`, `Evening Edition`, `Saved News`), filters by `geography` and `primary_genre`, switches reading language (`Bilingual`, `English`, `Bengali`), and lists outbound newspaper citation links (`article_url`).
* **`views/admin_portal.py`**: Provides editorial controls to trigger `run_ingestion_cycle(...)` on demand, review/approve/reject `flagged_review` stories, and inspect ingestion diagnostics.

---

## 6. Chronological Troubleshooting & Engineering Log

1. **Verbatim Headlines & Single-Reference Isolation:**
   * Existing Supabase rows retained older headlines created before `processor.py` updates; fallback logic previously copied `primary["title"]`.
   * Added `_is_verbatim_copy` overlap detection (`>= 50%` content-word overlap rejection), `_rewrite_headline_strict`, and structural non-verbatim fallbacks.
2. **GitHub Actions Exit Code 1 (`NameError: name 'skipped' is not defined`):**
   * Line 1003 of `ingestion/processor.py` had a truncated paste (`skipped` instead of `skipped_dups = 0`). Restored the full file cleanly.
3. **False-Positive Multi-Source Clustering (`PM Modi in Philippines` + `UK Brexit` + `BJP Mathura Meet`):**
   * Loose Jaccard similarity (`>= 0.18` on 1 token) and unstripped `"Read more at: http://..."` RSS footers caused unrelated articles sharing generic tokens (`"modi"`, `"bjp"`, `"meet"`) to merge.
   * Added RSS boilerplate stripping in `_clean_text()`, raised clustering strictness, and introduced `used_source_indices` so the LLM verifies exact event co-reference before attaching outbound URLs to `story_references`.
4. **Scientific Clustering Roadmap:**
   * Agreed to transition `cluster_items` from surface keyword overlap to **Multilingual Dense Vector Embeddings + Cosine Similarity** (`gemini-embedding-001`, $\tau \ge 0.82$ within a 24-hour window) and canonical event tuples $(\text{Actor}, \text{Action}, \text{Location/Target}, \text{Date})$.

---

## 7. Next Immediate Steps

1. **Upgrade `cluster_items` to Multilingual Semantic Embeddings (`gemini-embedding-001`):** Replace surface keyword matching with dense vector cosine similarity ($\tau \ge 0.82$) + 24-hour temporal windowing when requested.
2. **Refactor `views/reader_portal.py`:** Share your current `views/reader_portal.py` to implement the single-row horizontal broadsheet navigation bar shown in Section 3B.