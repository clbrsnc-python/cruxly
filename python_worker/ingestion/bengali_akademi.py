"""Layer 3 Deterministic Paschimbanga Bangla Akademi Spelling & Editorial Guardrails."""

from __future__ import annotations

import re
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

BANGLA_AKADEMI_SPELLING_MAP: list[tuple[re.Pattern[str], str]] = [
    # Bangladeshi -> West Bengal / Paschimbanga Bangla Akademi standard
    (re.compile(r"(?<![\u0980-\u09FF])গ্রেপ্তার(?![\u0980-\u09FF])"), "গ্রেফতার"),
    (re.compile(r"(?<![\u0980-\u09FF])গ্রেপ্তারি(?![\u0980-\u09FF])"), "গ্রেফতারি"),
    (re.compile(r"(?<![\u0980-\u09FF])ইসরাইল(?![\u0980-\u09FF])"), "ইজরায়েল"),
    (re.compile(r"(?<![\u0980-\u09FF])ইসরায়েল(?![\u0980-\u09FF])"), "ইজরায়েল"),
    (re.compile(r"(?<![\u0980-\u09FF])মিয়ানমার(?![\u0980-\u09FF])"), "মায়ানমার"),
    (re.compile(r"(?<![\u0980-\u09FF])ভুয়া(?![\u0980-\u09FF])"), "ভুয়ো"),
    (re.compile(r"(?<![\u0980-\u09FF])নাস্তা(?![\u0980-\u09FF])"), "জলখাবার"),
    (re.compile(r"(?<![\u0980-\u09FF])গোসল(?![\u0980-\u09FF])"), "স্নান"),
    (re.compile(r"(?<![\u0980-\u09FF])দাওয়াত(?![\u0980-\u09FF])"), "আমন্ত্রণ"),
    # Standard Kolkata broadsheet proper-noun transliterations & anti-calque fixes
    (re.compile(r"(?<![\u0980-\u09FF])নোইডা"), "নয়ডা"),
    (re.compile(r"(?<![\u0980-\u09FF])নইডা"), "নয়ডা"),
    (re.compile(r"(?<![\u0980-\u09FF])মুম্বাই"), "মুম্বই"),
    (re.compile(r"(?<![\u0980-\u09FF])লখনৌ"), "লখনউ"),
    (re.compile(r"গরু টেনে গাড়ি"), "গরুর গাড়ি"),
    (re.compile(r"বিয়ে সেবা"), "বিবাহ-আয়োজক সংস্থা"),
    # Archaic long-ঈ -> Modern Paschimbanga Bangla Akademi short-ই
    (re.compile(r"(?<![\u0980-\u09FF])সরকারী(?![\u0980-\u09FF])"), "সরকারি"),
    (re.compile(r"(?<![\u0980-\u09FF])বেসরকারী(?![\u0980-\u09FF])"), "বেসরকারি"),
    (re.compile(r"(?<![\u0980-\u09FF])জরুরী(?![\u0980-\u09FF])"), "জরুরি"),
    (re.compile(r"(?<![\u0980-\u09FF])জানুয়ারী(?![\u0980-\u09FF])"), "জানুয়ারি"),
    (re.compile(r"(?<![\u0980-\u09FF])ফেব্রুয়ারী(?![\u0980-\u09FF])"), "ফেব্রুয়ারি"),
    (re.compile(r"(?<![\u0980-\u09FF])ইংরেজী(?![\u0980-\u09FF])"), "ইংরেজি"),
    (re.compile(r"(?<![\u0980-\u09FF])চাকুরী(?![\u0980-\u09FF])"), "চাকরি"),
    (re.compile(r"(?<![\u0980-\u09FF])চাকরী(?![\u0980-\u09FF])"), "চাকরি"),
    (re.compile(r"(?<![\u0980-\u09FF])বাড়ী(?![\u0980-\u09FF])"), "বাড়ি"),
    (re.compile(r"(?<![\u0980-\u09FF])গাড়ী(?![\u0980-\u09FF])"), "গাড়ি"),
    (re.compile(r"(?<![\u0980-\u09FF])তৈরী(?![\u0980-\u09FF])"), "তৈরি"),
    (re.compile(r"(?<![\u0980-\u09FF])দাবী(?![\u0980-\u09FF])"), "দাবি"),
    (re.compile(r"(?<![\u0980-\u09FF])শ্রেণী(?![\u0980-\u09FF])"), "শ্রেণি"),
    (re.compile(r"(?<![\u0980-\u09FF])পাখী(?![\u0980-\u09FF])"), "পাখি"),
    (re.compile(r"(?<![\u0980-\u09FF])হাতী(?![\u0980-\u09FF])"), "হাতি"),
    (re.compile(r"(?<![\u0980-\u09FF])খুশী(?![\u0980-\u09FF])"), "খুশি"),
    (re.compile(r"(?<![\u0980-\u09FF])রননীতি(?![\u0980-\u09FF])"), "রণনীতি"),
    # Sadhu-bhasha leakage -> মান্য চলিত রীতি
    (re.compile(r"(?<![\u0980-\u09FF])করিয়াছেন(?![\u0980-\u09FF])"), "করেছেন"),
    (re.compile(r"(?<![\u0980-\u09FF])করিয়াছে(?![\u0980-\u09FF])"), "করেছে"),
    (re.compile(r"(?<![\u0980-\u09FF])হইয়াছে(?![\u0980-\u09FF])"), "হয়েছে"),
    (re.compile(r"(?<![\u0980-\u09FF])হইয়াছিল(?![\u0980-\u09FF])"), "হয়েছিল"),
    (re.compile(r"(?<![\u0980-\u09FF])বলিয়াছেন(?![\u0980-\u09FF])"), "বলেছেন"),
    (re.compile(r"(?<![\u0980-\u09FF])জানাইয়াছেন(?![\u0980-\u09FF])"), "জানিয়েছেন"),
    (re.compile(r"(?<![\u0980-\u09FF])তাহা(?![\u0980-\u09FF])"), "তা"),
    (re.compile(r"(?<![\u0980-\u09FF])যাহা(?![\u0980-\u09FF])"), "যা"),
]

_BN_NUM_WORDS = (
    "এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|এগারো|বারো|তেরো|চোদ্দ|পনেরো|ষোলো|"
    "সতেরো|আঠারো|উনিশ|বিশ|একুশ|বাইশ|তেইশ|চব্বিশ|পঁচিশ|ছাব্বিশ|সাতাশ|আঠাশ|ঊনত্রিশ|"
    "ত্রিশ|পঁয়ত্রিশ|চল্লিশ|পঁয়তাল্লিশ|পঞ্চাশ|ষাট|সত্তর|আশি|নব্বই"
)
_AGE_CALQUE_RE = re.compile(rf"([০-৯0-9]+|{_BN_NUM_WORDS})[\s\-\u2010-\u2015]*বছরীয়?[াীের]*")
# Move Bengali case suffixes inside CLOSING quotation marks only (never touch opening quotes or split য়)
_QUOTE_SUFFIX_RE = re.compile(r"(?<=[\u0980-\u09FF])([’'\"])(এর|কে|তে|টা|টি|য়|ে|র)(?![\u0980-\u09FF])")

_ASTROLOGY_RE = re.compile(
    r"(\bhoroscope\b|\bastrology\b|\bzodiac\b|\btarot\b|\bpanchang\b|\brashifal\b|"
    r"/astrology/|/horoscope/|/rashifal/|রাশিফল|আজকের রাশিফল|দৈনিক রাশিফল|জ্যোতিষ|"
    r"পঞ্জিকা|ভাগ্যফল|মেষ রাশি|বৃষ রাশি|মিথুন রাশি|কর্কট রাশি|সিংহ রাশি|কন্যা রাশি|"
    r"তুলা রাশি|বৃশ্চিক রাশি|ধনু রাশি|মকর রাশি|কুম্ভ রাশি|মীন রাশি|"
    r"राशिफल|आज का राशिफल|ज्योतिष|पंचांग|टैरो)",
    re.IGNORECASE,
)

_STOP_WORDS = {
    "the", "and", "for", "with", "from", "into", "over", "after", "amid", "says", "new", "will", "two", "key",
}


def apply_bangla_akademi_orthography(text: str) -> str:
    if not text:
        return ""
    out = text
    for pattern, replacement in BANGLA_AKADEMI_SPELLING_MAP:
        out = pattern.sub(replacement, out)
    out = _AGE_CALQUE_RE.sub(r"\1 বছর বয়সী", out)
    out = _QUOTE_SUFFIX_RE.sub(r"\2\1", out)
    return re.sub(r"\s+", " ", out).strip()


def has_bengali_script(text: str) -> bool:
    return bool(re.search(r"[\u0980-\u09FF]{4,}", text or ""))


def is_astrology_item(title: str, snippet: str = "", url: str = "") -> bool:
    return bool(_ASTROLOGY_RE.search(f"{title} {snippet} {url}"))


def is_verbatim_copy(candidate: str, source_titles: list[str]) -> bool:
    cand_words = {
        w for w in re.findall(r"[a-z0-9]+", candidate.lower())
        if len(w) > 2 and w not in _STOP_WORDS
    }
    if len(cand_words) < 3:
        return True
    for src in source_titles:
        src_words = {
            w for w in re.findall(r"[a-z0-9]+", src.lower())
            if len(w) > 2 and w not in _STOP_WORDS
        }
        if not src_words:
            continue
        overlap = len(cand_words.intersection(src_words))
        ratio = overlap / max(1, min(len(cand_words), len(src_words)))
        if ratio >= 0.5:
            return True
    return False


def normalize_article_url(raw_url: str) -> str:
    cleaned = (raw_url or "").strip()
    if not cleaned:
        return ""
    parsed = urlparse(cleaned)
    filtered_q = [
        (k, v)
        for k, v in parse_qsl(parsed.query, keep_blank_values=False)
        if not re.match(r"^(utm_|fbclid|gclid|mc_|ref$)", k, re.IGNORECASE)
    ]
    return urlunparse(
        (parsed.scheme, parsed.netloc, parsed.path.rstrip("/"), "", urlencode(filtered_q), "")
    )


def evaluate_sensitive_gate(
    headline_en: str,
    brief_en: str,
    distinct_publishers: int,
    llm_flagged_sensitive: bool,
) -> tuple[str, str | None]:
    combined = f"{headline_en} {brief_en}".lower()
    flagged = llm_flagged_sensitive or bool(
        re.search(r"\bcommunal\b|\bmob lynch|\briot\b|\bsexual assault\b|\bminor raped\b|\bunverified\b", combined)
    )
    if flagged and distinct_publishers < 5:
        return (
            "flagged_review",
            f"Withheld per DPR sensitive-news rule: covered by {distinct_publishers}/5 required independent newspapers.",
        )
    return ("published", None)
