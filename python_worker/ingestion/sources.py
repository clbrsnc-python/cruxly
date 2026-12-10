"""All 15 DPR v1.1 newspapers with live RSS probe status and legal clearance posture."""

from __future__ import annotations

DEFAULT_GENRES: list[str] = [
    "Politics & Governance",
    "Economy & Business",
    "Science & Technology",
    "Health & Medicine",
    "Education",
    "Environment & Climate",
    "Sports",
    "Culture & Entertainment",
    "Crime & Law",
    "Infrastructure & Development",
    "Foreign Affairs & Geopolitics",
    "Society & Civic Issues",
]

# Permanently excluded per DPR editorial policy
BLOCKED_SOURCES = {"abp ananda", "ganashakti"}

DPR_SOURCES = [
    {
        "name": "The Hindu",
        "language": "en",
        "geography": "National",
        "direct_rss_urls": [
            "https://www.thehindu.com/news/national/feeder/default.rss",
            "https://www.thehindu.com/news/international/feeder/default.rss",
        ],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "Hindustan Times",
        "language": "en",
        "geography": "National",
        "direct_rss_urls": [
            "https://www.hindustantimes.com/feeds/rss/india-news/rssfeed.xml",
            "https://www.hindustantimes.com/feeds/rss/cities/kolkata-news/rssfeed.xml",
        ],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "The Times of India",
        "language": "en",
        "geography": "National",
        "direct_rss_urls": [
            "https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms",
            "https://timesofindia.indiatimes.com/rssfeeds/-2128830821.cms",
        ],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "Business Standard",
        "language": "en",
        "geography": "National",
        "direct_rss_urls": [
            "https://www.business-standard.com/rss/home_page_top_stories.rss",
        ],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "Sangbad Pratidin",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://www.sangbadpratidin.in/feed/"],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "Uttarbanga Sambad",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://uttarbangasambad.com/feed/"],
        "legal_status": "approved",
        "is_active": True,
    },
    {
        "name": "Prabhat Khabar",
        "language": "hi",
        "geography": "State",
        "direct_rss_urls": ["https://www.prabhatkhabar.com/feed"],
        "legal_status": "approved",
        "is_active": True,
    },
    # Discovery-only / legally restricted until explicitly cleared in Admin Console
    {
        "name": "The Indian Express",
        "language": "en",
        "geography": "National",
        "direct_rss_urls": ["https://indianexpress.com/feed/"],
        "legal_status": "restricted",
        "is_active": False,
    },
    {
        "name": "The Telegraph",
        "language": "en",
        "geography": "State",
        "direct_rss_urls": ["https://www.telegraphindia.com/rss.xml"],
        "legal_status": "restricted",
        "is_active": False,
    },
    {
        "name": "The Statesman",
        "language": "en",
        "geography": "State",
        "direct_rss_urls": ["https://www.thestatesman.com/feed"],
        "legal_status": "restricted",
        "is_active": False,
    },
    {
        "name": "Anandabazar Patrika",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://www.anandabazar.com/rss.xml"],
        "legal_status": "restricted",
        "is_active": False,
    },
    {
        "name": "Bartaman",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://bartamanpatrika.com/rss.xml"],
        "legal_status": "inaccessible",
        "is_active": False,
    },
    {
        "name": "Ei Samay",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://eisamay.com/rss.xml"],
        "legal_status": "inaccessible",
        "is_active": False,
    },
    {
        "name": "Aajkaal",
        "language": "bn",
        "geography": "State",
        "direct_rss_urls": ["https://www.aajkaal.in/rss.xml"],
        "legal_status": "inaccessible",
        "is_active": False,
    },
    {
        "name": "Punjab Kesari",
        "language": "hi",
        "geography": "National",
        "direct_rss_urls": ["https://www.punjabkesari.in/rss.xml"],
        "legal_status": "inaccessible",
        "is_active": False,
    },
]
