// Layer 3 Deterministic Paschimbanga Bangla Akademi Spelling & Editorial Guardrails
// Enforces Kolkata broadsheet standard (মান্য চলিত রীতি), bans Bangladeshi orthography
// and Hindi morphological calques, removes astrology items, and checks non-verbatim titles.

export const BANGLA_AKADEMI_SPELLING_MAP: Array<[RegExp, string]> = [
  // Bangladeshi -> Paschimbanga Bangla Akademi / Kolkata Broadsheet standard
  [/(?<![\u0980-\u09FF])গ্রেপ্তার(?![\u0980-\u09FF])/g, 'গ্রেফতার'],
  [/(?<![\u0980-\u09FF])গ্রেপ্তারি(?![\u0980-\u09FF])/g, 'গ্রেফতারি'],
  [/(?<![\u0980-\u09FF])ইসরাইল(?![\u0980-\u09FF])/g, 'ইজরায়েল'],
  [/(?<![\u0980-\u09FF])ইসরায়েল(?![\u0980-\u09FF])/g, 'ইজরায়েল'],
  [/(?<![\u0980-\u09FF])মিয়ানমার(?![\u0980-\u09FF])/g, 'মায়ানমার'],
  [/(?<![\u0980-\u09FF])ভুয়া(?![\u0980-\u09FF])/g, 'ভুয়ো'],
  [/(?<![\u0980-\u09FF])নাস্তা(?![\u0980-\u09FF])/g, 'জলখাবার'],
  [/(?<![\u0980-\u09FF])গোসল(?![\u0980-\u09FF])/g, 'স্নান'],
  [/(?<![\u0980-\u09FF])দাওয়াত(?![\u0980-\u09FF])/g, 'আমন্ত্রণ'],

  // Standard Kolkata broadsheet proper-noun transliterations & anti-calque fixes
  [/(?<![\u0980-\u09FF])নোইডা/g, 'নয়ডা'],
  [/(?<![\u0980-\u09FF])নইডা/g, 'নয়ডা'],
  [/(?<![\u0980-\u09FF])মুম্বাই/g, 'মুম্বই'],
  [/(?<![\u0980-\u09FF])লখনৌ/g, 'লখনউ'],
  [/গরু টেনে গাড়ি/g, 'গরুর গাড়ি'],
  [/বিয়ে সেবা/g, 'বিবাহ-আয়োজক সংস্থা'],

  // Archaic long-ঈ -> Modern Paschimbanga Bangla Akademi short-ই
  [/(?<![\u0980-\u09FF])সরকারী(?![\u0980-\u09FF])/g, 'সরকারি'],
  [/(?<![\u0980-\u09FF])বেসরকারী(?![\u0980-\u09FF])/g, 'বেসরকারি'],
  [/(?<![\u0980-\u09FF])জরুরী(?![\u0980-\u09FF])/g, 'জরুরি'],
  [/(?<![\u0980-\u09FF])জানুয়ারী(?![\u0980-\u09FF])/g, 'জানুয়ারি'],
  [/(?<![\u0980-\u09FF])ফেব্রুয়ারী(?![\u0980-\u09FF])/g, 'ফেব্রুয়ারি'],
  [/(?<![\u0980-\u09FF])ইংরেজী(?![\u0980-\u09FF])/g, 'ইংরেজি'],
  [/(?<![\u0980-\u09FF])চাকুরী(?![\u0980-\u09FF])/g, 'চাকরি'],
  [/(?<![\u0980-\u09FF])চাকরী(?![\u0980-\u09FF])/g, 'চাকরি'],
  [/(?<![\u0980-\u09FF])বাড়ী(?![\u0980-\u09FF])/g, 'বাড়ি'],
  [/(?<![\u0980-\u09FF])গাড়ী(?![\u0980-\u09FF])/g, 'গাড়ি'],
  [/(?<![\u0980-\u09FF])তৈরী(?![\u0980-\u09FF])/g, 'তৈরি'],
  [/(?<![\u0980-\u09FF])দাবী(?![\u0980-\u09FF])/g, 'দাবি'],
  [/(?<![\u0980-\u09FF])শ্রেণী(?![\u0980-\u09FF])/g, 'শ্রেণি'],
  [/(?<![\u0980-\u09FF])পাখী(?![\u0980-\u09FF])/g, 'পাখি'],
  [/(?<![\u0980-\u09FF])হাতী(?![\u0980-\u09FF])/g, 'হাতি'],
  [/(?<![\u0980-\u09FF])খুশী(?![\u0980-\u09FF])/g, 'খুশি'],
  [/(?<![\u0980-\u09FF])রননীতি(?![\u0980-\u09FF])/g, 'রণনীতি'],

  // Sadhu-bhasha leakage -> মান্য চলিত রীতি
  [/(?<![\u0980-\u09FF])করিয়াছেন(?![\u0980-\u09FF])/g, 'করেছেন'],
  [/(?<![\u0980-\u09FF])করিয়াছে(?![\u0980-\u09FF])/g, 'করেছে'],
  [/(?<![\u0980-\u09FF])হইয়াছে(?![\u0980-\u09FF])/g, 'হয়েছে'],
  [/(?<![\u0980-\u09FF])হইয়াছিল(?![\u0980-\u09FF])/g, 'হয়েছিল'],
  [/(?<![\u0980-\u09FF])বলিয়াছেন(?![\u0980-\u09FF])/g, 'বলেছেন'],
  [/(?<![\u0980-\u09FF])জানাইয়াছেন(?![\u0980-\u09FF])/g, 'জানিয়েছেন'],
  [/(?<![\u0980-\u09FF])তাহা(?![\u0980-\u09FF])/g, 'তা'],
  [/(?<![\u0980-\u09FF])যাহা(?![\u0980-\u09FF])/g, 'যা'],
];

const BN_NUM_WORDS =
  'এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|এগারো|বারো|তেরো|চোদ্দ|পনেরো|ষোলো|সতেরো|আঠারো|উনিশ|বিশ|একুশ|বাইশ|তেইশ|চব্বিশ|পঁচিশ|ছাব্বিশ|সাতাশ|আঠাশ|ঊনত্রিশ|ত্রিশ|পঁয়ত্রিশ|চল্লিশ|পঁয়তাল্লিশ|পঞ্চাশ|ষাট|সত্তর|আশি|নব্বই';

const AGE_CALQUE_REGEX = new RegExp(
  `([০-৯0-9]+|${BN_NUM_WORDS})[\\s\\-\\u2010-\\u2015]*বছরীয়?[াীের]*`,
  'g',
);

export function applyBanglaAkademiOrthography(input: string): string {
  if (!input) return '';
  let text = input;
  for (const [pattern, replacement] of BANGLA_AKADEMI_SPELLING_MAP) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(AGE_CALQUE_REGEX, '$1 বছর বয়সী');
  // Keep Bengali case suffixes inside CLOSING quotation marks only (never touch opening quotes or split nukta letters like য়)
  text = text.replace(/(?<=[\u0980-\u09FF])([’'"])(এর|কে|তে|টা|টি|য়|ে|র)(?![\u0980-\u09FF])/g, '$2$1');
  return text.replace(/\s+/g, ' ').trim();
}

export function hasBengaliScript(text: string): boolean {
  return /[\u0980-\u09FF]{4,}/.test(text || '');
}

const ASTROLOGY_PATTERN =
  /(\bhoroscope\b|\bastrology\b|\bzodiac\b|\btarot\b|\bpanchang\b|\brashifal\b|\baries\b|\btaurus\b|\bgemini\b|\bscorpio\b|\bsagittarius\b|\bcapricorn\b|\baquarius\b|\bpisces\b|\/astrology\/|\/horoscope\/|\/rashifal\/|রাশিফল|আজকের রাশিফল|দৈনিক রাশিফল|জ্যোতিষ|পঞ্জিকা|ভাগ্যফল|মেষ রাশি|বৃষ রাশি|মিথুন রাশি|কর্কট রাশি|সিংহ রাশি|কন্যা রাশি|তুলা রাশি|বৃশ্চিক রাশি|ধনু রাশি|মকর রাশি|কুম্ভ রাশি|মীন রাশি|राशिफल|आज का राशिफल|ज्योतिष|पंचांग|टैरो)/i;

export function isAstrologyItem(title: string, snippet = '', url = ''): boolean {
  return ASTROLOGY_PATTERN.test(`${title} ${snippet} ${url}`);
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'over', 'after', 'amid', 'says', 'new', 'will', 'two', 'key',
]);

export function isVerbatimCopy(candidate: string, sourceTitles: string[]): boolean {
  const candWords = (candidate.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
    (w) => w.length > 2 && !STOP_WORDS.has(w),
  );
  if (candWords.length < 3) return true;
  const candSet = new Set(candWords);

  for (const src of sourceTitles) {
    const srcWords = (src.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
      (w) => w.length > 2 && !STOP_WORDS.has(w),
    );
    if (!srcWords.length) continue;
    const srcSet = new Set(srcWords);
    let overlap = 0;
    for (const w of candSet) {
      if (srcSet.has(w)) overlap += 1;
    }
    const ratio = overlap / Math.max(1, Math.min(candSet.size, srcSet.size));
    if (ratio >= 0.5) return true;
  }
  return false;
}

export function normalizeArticleUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const keep = new URLSearchParams();
    for (const [k, v] of parsed.searchParams.entries()) {
      if (!/^(utm_|fbclid|gclid|mc_|ref$)/i.test(k)) {
        keep.append(k, v);
      }
    }
    parsed.search = keep.toString();
    parsed.hash = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return trimmed;
  }
}

export function evaluateSensitiveThreshold(
  headlineEn: string,
  briefEn: string,
  distinctPublisherCount: number,
  llmFlaggedSensitive: boolean,
): { status: 'published' | 'flagged_review'; withheldReason: string | null } {
  const combined = `${headlineEn} ${briefEn}`.toLowerCase();
  const sensitivePattern =
    /\bcommunal\b|\bmob lynch|\briot\b|\bsexual assault\b|\bminor raped\b|\bunverified\b/i.test(combined);

  if (llmFlaggedSensitive || sensitivePattern) {
    if (distinctPublisherCount < 5) {
      return {
        status: 'flagged_review',
        withheldReason: `Withheld per DPR sensitive-news rule: covered by ${distinctPublisherCount}/5 required genuinely independent newspapers.`,
      };
    }
  }
  return { status: 'published', withheldReason: null };
}
