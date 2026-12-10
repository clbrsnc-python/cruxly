import { GoogleGenAI, Type } from '@google/genai';
import {
  applyBanglaAkademiOrthography,
  evaluateSensitiveThreshold,
  hasBengaliScript,
  isAstrologyItem,
  isVerbatimCopy,
  normalizeArticleUrl,
} from './bengaliAkademi.js';
import {
  listGenres,
  listSources,
  recordSourceCheck,
  saveStory,
  upsertHealthCheck,
} from './db.js';
import type { EditionSlot, Geography, StoryRecord, StoryReference } from '../src/types/cruxly.js';

interface RawRssItem {
  sourceName: string;
  language: 'en' | 'bn' | 'hi';
  defaultGeography: Geography;
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

function decodeXmlEntities(input: string): string {
  return (input || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssXml(xml: string, sourceName: string, language: 'en' | 'bn' | 'hi', defaultGeography: Geography): RawRssItem[] {
  const items: RawRssItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 14)) {
    const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = block.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i);
    const pubMatch = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);

    const title = decodeXmlEntities(titleMatch?.[1] || '');
    const link = normalizeArticleUrl(decodeXmlEntities(linkMatch?.[1] || ''));
    const description = decodeXmlEntities(descMatch?.[1] || '').slice(0, 500);
    const rawDate = decodeXmlEntities(pubMatch?.[1] || '');
    const parsedTime = rawDate ? Date.parse(rawDate) : Date.now();
    const pubDate = Number.isNaN(parsedTime) ? new Date().toISOString() : new Date(parsedTime).toISOString();

    if (!title || !link || !/^https?:\/\//i.test(link)) continue;
    if (isAstrologyItem(title, description, link)) continue;
    if (/\bopinion\b|\beditorial\b|\bcommentary\b|\bcolumn\b/i.test(`${title} ${link}`)) continue;

    items.push({
      sourceName,
      language,
      defaultGeography,
      title,
      link,
      description,
      pubDate,
    });
  }
  return items;
}

function extractKeywords(text: string): Set<string> {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'amid',
    'india', 'news', 'says', 'said', 'will', 'have', 'been', 'more', 'than', 'about', 'what',
  ]);
  const tokens = (text.toLowerCase().match(/[a-z0-9\u0980-\u09FF]{3,}/g) || []).filter((t) => !stop.has(t));
  return new Set(tokens);
}

function clusterItems(items: RawRssItem[]): RawRssItem[][] {
  const clusters: Array<{ items: RawRssItem[]; keywords: Set<string> }> = [];

  for (const item of items) {
    const kw = extractKeywords(`${item.title} ${item.description.slice(0, 140)}`);
    let matched: { items: RawRssItem[]; keywords: Set<string> } | null = null;

    for (const c of clusters) {
      let overlap = 0;
      for (const word of kw) {
        if (c.keywords.has(word)) overlap += 1;
      }
      const denom = Math.max(1, Math.min(kw.size, c.keywords.size));
      if (overlap >= 3 && overlap / denom >= 0.35) {
        matched = c;
        break;
      }
    }

    if (matched) {
      if (!matched.items.some((x) => x.link === item.link)) {
        matched.items.push(item);
        for (const w of kw) matched.keywords.add(w);
      }
    } else {
      clusters.push({ items: [item], keywords: kw });
    }
  }

  return clusters
    .sort((a, b) => b.items.length - a.items.length || b.items[0].pubDate.localeCompare(a.items[0].pubDate))
    .map((c) => c.items);
}

function getCurrentEditionSlot(): EditionSlot {
  const istHour = (new Date().getUTCHours() + 5 + (new Date().getUTCMinutes() >= 30 ? 1 : 0)) % 24;
  if (istHour >= 5 && istHour < 12) return 'morning';
  if (istHour >= 17 && istHour <= 22) return 'evening';
  return 'live';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function callGroqJson<T>(systemPrompt: string, userPrompt: string): Promise<T | null> {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  const models = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
  for (const model of models) {
    try {
      const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${groqKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        console.warn(`[Cruxly Groq ${model}] HTTP ${resp.status}: ${errBody.slice(0, 180)}`);
        continue;
      }
      const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content?.trim();
      if (content) {
        return JSON.parse(content) as T;
      }
    } catch (err) {
      console.warn(`[Cruxly Groq ${model}] Failed:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}

interface SynthesizedBriefing {
  headline_en: string;
  headline_bn: string;
  primary_genre: string;
  secondary_genres: string[];
  geography: Geography;
  state_name: string | null;
  is_breaking: boolean;
  is_sensitive: boolean;
  summary_en: {
    brief: string;
    standard: string;
    detailed: string;
    what_happened: string;
    important_details: string;
    different_perspectives: string;
    what_happens_next: string;
  };
  summary_bn: {
    brief: string;
    standard: string;
    detailed: string;
    what_happened: string;
    important_details: string;
    different_perspectives: string;
    what_happens_next: string;
  };
}

async function synthesizeClusterWithFailover(
  cluster: RawRssItem[],
  allowedGenres: string[],
): Promise<{ briefing: SynthesizedBriefing; providerUsed: 'groq' | 'gemini' }> {
  const nonHindi = cluster.filter((c) => c.language !== 'hi');
  const hasBnSource = nonHindi.some((c) => c.language === 'bn');
  const sourcePayload = nonHindi
    .map(
      (item, idx) =>
        `[Source ${idx + 1}: ${item.sourceName} | Lang: ${item.language} | URL: ${item.link}]\nHeadline: ${item.title}\nExcerpt: ${item.description}`,
    )
    .join('\n\n');

  const systemInstruction = `You are the Chief Editor of Cruxly, a high-trust bilingual broadsheet news intelligence desk in Kolkata, India.
Follow EVERY editorial guardrail strictly:
1. Synthesise ONE unified factual news report from the provided clippings. NEVER write newspaper-by-newspaper summaries ("The Hindu reported..., TOI said..."). NEVER invent or hallucinate states, assemblies, countries, or people not explicitly present in the clippings.
2. GEOGRAPHY ACCURACY (CRITICAL): Determine geography ("State"|"National"|"International") and state_name STRICTLY from the countries/cities/institutions actually named in the headline, excerpt, and URL (e.g., '/world/' or Israel/US/Europe -> "International" with state_name=null). NEVER assume a Bengali newspaper article is about West Bengal unless West Bengal or a West Bengal location/institution is explicitly named.
3. ENGLISH SCRIPT PURITY (CRITICAL): headline_en and EVERY field in summary_en MUST be 100% pure, idiomatic English (Latin script ONLY — ZERO Bengali or Devanagari characters and ZERO half-transliterated words like "Beoyারish" or "Beoyarish"; always translate into natural English such as "unclaimed").
3. Write an ORIGINAL, non-verbatim English headline (must NOT copy source headline phrasing) strictly faithful to the named entities in the clipping.
4. If two sources report conflicting numbers/casualties/figures, OMIT the conflicting figure rather than guessing.
5. Choose primary_genre strictly from: ${allowedGenres.join(', ')}.
6. Never include opinion, astrology, or speculation.
7. BENGALI EDITORIAL STANDARD (TOP PRIORITY):
   - Write natural, authoritative West Bengal Kolkata broadsheet prose (মান্য চলিত রীতি — Anandabazar / Sangbad Pratidin editorial tone).
   - Strictly obey Paschimbanga Bangla Akademi spelling: গ্রেফতার (never গ্রেপ্তার), ইজরায়েল (never ইসরাইল/ইসরায়েল), মায়ানমার (never মিয়ানমার), ভুয়ো (never ভুয়া), সরকারি (never সরকারী), জরুরি (never জরুরী), জানুয়ারি, ফেব্রুয়ারি, চাকরি, তৈরি, দাবি, শ্রেণি, গাড়ি, বাড়ি, পাখি, হাতি, খুশি.
   - Use accurate Kolkata broadsheet proper-noun transliterations: Noida -> নয়ডা (never নোইডা), Yuva Sathi -> যুবসাথী, Mumbai -> মুম্বই, Lucknow -> লখনউ, Bengaluru -> বেঙ্গালুরু, Karnataka -> কর্ণাটক.
   - NEVER use Sadhu-bhasha verbs (করিয়াছেন, হইয়াছে) or Hindi calques (never use "৪৫ বছরীয়" — always write "৪৫ বছর বয়সী").
   - Always populate EVERY field of summary_bn (brief, standard, detailed, what_happened, important_details) in natural Bengali.
   - If the original clipping is in Bengali, draft the Bengali directly from the Bengali source rather than back-translating from English.`;

  const jsonContract = `Return ONLY valid JSON with exact keys: headline_en, headline_bn, primary_genre, secondary_genres (array), geography ("State"|"National"|"International"), state_name (string or null), is_breaking (boolean), is_sensitive (boolean), summary_en ({brief, standard, detailed, what_happened, important_details, different_perspectives, what_happens_next}), summary_bn ({brief, standard, detailed, what_happened, important_details, different_perspectives, what_happens_next}).`;

  const ai = getGeminiClient();
  // 1. Primary: Groq for English clusters; Gemini primary for Bengali-source clusters (when GEMINI_API_KEY is available)
  let parsed: SynthesizedBriefing | null =
    hasBnSource && ai
      ? null
      : await callGroqJson<SynthesizedBriefing>(
          systemInstruction,
          `${jsonContract}\n\nSynthesise the following verified publisher clippings:\n\n${sourcePayload}`,
        );
  let providerUsed: 'groq' | 'gemini' = 'groq';

  // 2. Gemini gemini-4-hydrogen (Primary for Bengali sources; Failover for English sources)
  if (!parsed && ai) {
    providerUsed = 'gemini';
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Synthesise the following verified publisher clippings into a structured bilingual (English + West Bengal Bengali) briefing:\n\n${sourcePayload}`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline_en: { type: Type.STRING },
            headline_bn: { type: Type.STRING },
            primary_genre: { type: Type.STRING },
            secondary_genres: { type: Type.ARRAY, items: { type: Type.STRING } },
            geography: { type: Type.STRING, enum: ['State', 'National', 'International'] },
            state_name: { type: Type.STRING, nullable: true },
            is_breaking: { type: Type.BOOLEAN },
            is_sensitive: { type: Type.BOOLEAN },
            summary_en: {
              type: Type.OBJECT,
              properties: {
                brief: { type: Type.STRING },
                standard: { type: Type.STRING },
                detailed: { type: Type.STRING },
                what_happened: { type: Type.STRING },
                important_details: { type: Type.STRING },
                different_perspectives: { type: Type.STRING },
                what_happens_next: { type: Type.STRING },
              },
              required: [
                'brief',
                'standard',
                'detailed',
                'what_happened',
                'important_details',
                'different_perspectives',
                'what_happens_next',
              ],
            },
            summary_bn: {
              type: Type.OBJECT,
              properties: {
                brief: { type: Type.STRING },
                standard: { type: Type.STRING },
                detailed: { type: Type.STRING },
                what_happened: { type: Type.STRING },
                important_details: { type: Type.STRING },
                different_perspectives: { type: Type.STRING },
                what_happens_next: { type: Type.STRING },
              },
              required: [
                'brief',
                'standard',
                'detailed',
                'what_happened',
                'important_details',
                'different_perspectives',
                'what_happens_next',
              ],
            },
          },
          required: [
            'headline_en',
            'headline_bn',
            'primary_genre',
            'secondary_genres',
            'geography',
            'is_breaking',
            'is_sensitive',
            'summary_en',
            'summary_bn',
          ],
        },
      },
    });
    if (response.text) {
      parsed = JSON.parse(response.text) as SynthesizedBriefing;
    }
  }
  if (!parsed && hasBnSource) {
    providerUsed = 'groq';
    parsed = await callGroqJson<SynthesizedBriefing>(
      systemInstruction,
      `${jsonContract}\n\nSynthesise the following verified publisher clippings:\n\n${sourcePayload}`,
    );
  }
  if (!parsed) {
    throw new Error('Neither GROQ_API_KEY nor GEMINI_API_KEY succeeded for synthesis.');
  }

  // Non-verbatim headline enforcement
  const enSourceTitles = nonHindi.filter((c) => c.language === 'en').map((c) => c.title);
  if (enSourceTitles.length > 0 && isVerbatimCopy(parsed.headline_en, enSourceTitles)) {
    const rewriteGroq = await callGroqJson<{ headline_en: string }>(
      'Rewrite the news headline cleanly into original wording under 14 words. Return JSON {"headline_en":"..."} only.',
      `Original sources: ${enSourceTitles.join(' | ')}\nDraft: ${parsed.headline_en}`,
    );
    if (rewriteGroq?.headline_en && !isVerbatimCopy(rewriteGroq.headline_en, enSourceTitles)) {
      parsed.headline_en = rewriteGroq.headline_en.trim();
    } else if (ai) {
      const rewriteResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rewrite this news headline so it is completely original in wording (under 14 words, no quotes, zero overlap with source phrasing) while keeping the exact same factual meaning.\nOriginal sources: ${enSourceTitles.join(' | ')}\nDraft: ${parsed.headline_en}`,
      });
      const candidate = (rewriteResp.text || '').replace(/^["']|["']$/g, '').trim();
      if (candidate && !isVerbatimCopy(candidate, enSourceTitles)) {
        parsed.headline_en = candidate;
      }
    }
  }

  // Layer 2: Senior Kolkata Bengali Editor transcreation pass (Gemini gemini-4-hydrogen primary -> Groq failover)
  const proofPrompt = `You are a Senior Bengali News Editor at a top Kolkata daily (Anandabazar Patrika / Sangbad Pratidin desk).
REWRITE and polish the Bengali news report below directly from the English factual report so it reads like natural, idiomatic West Bengal Bengali journalism (মান্য চলিত রীতি) — NEVER a literal word-for-word translation.
STRICT RULES:
1. Replace stiff machine-translation calques with natural Bengali idioms (e.g., "bullock cart" -> "গরুর গাড়ি" never "গরু টেনে গাড়ি"; "wedding services" -> "বিবাহ-আয়োজক সংস্থা" never "বিয়ে সেবা"; "online users" -> "নেটিজেনরা"; "45-year-old" -> "৪৫ বছর বয়সী" never "৪৫ বছরীয়"). Avoid clumsy verb repetition in the same sentence.
2. Strictly follow Paschimbanga Bangla Akademi spelling: গ্রেফতার, ইজরায়েল, মায়ানমার, ভুয়ো, সরকারি, জরুরি, জানুয়ারি, ফেব্রুয়ারি, চাকরি, তৈরি, দাবি, শ্রেণি, বাড়ি, গাড়ি, পাখি, হাতি, খুশি.
3. Accurate Kolkata proper-noun transliteration: Noida->নয়ডা, Yuva Sathi->যুবসাথী, Mumbai->মুম্বই, Lucknow->লখনউ, Bengaluru->বেঙ্গালুরু.
4. Preserve factual accuracy and return ONLY valid JSON with exact keys "headline_bn" and "summary_bn" (brief, standard, detailed, what_happened, important_details, different_perspectives, what_happens_next).

ENGLISH FACTUAL REPORT:
${JSON.stringify({ headline_en: parsed.headline_en, summary_en: parsed.summary_en })}

DRAFT BENGALI TO REWRITE:
${JSON.stringify({ headline_bn: parsed.headline_bn, summary_bn: parsed.summary_bn })}`;

  try {
    let proofed: Pick<SynthesizedBriefing, 'headline_bn' | 'summary_bn'> | null = null;
    if (ai) {
      const proofResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: proofPrompt,
        config: {
          responseMimeType: 'application/json',
        },
      });
      if (proofResp.text) {
        proofed = JSON.parse(proofResp.text) as Pick<SynthesizedBriefing, 'headline_bn' | 'summary_bn'>;
      }
    }
    if (!proofed) {
      proofed = await callGroqJson<Pick<SynthesizedBriefing, 'headline_bn' | 'summary_bn'>>(
        'You are Senior Bengali Editor in Kolkata writing natural idiomatic West Bengal broadsheet Bengali. Output valid JSON only.',
        proofPrompt,
      );
    }
    if (proofed && hasBengaliScript(proofed.headline_bn)) {
      parsed.headline_bn = proofed.headline_bn;
      if (proofed.summary_bn && typeof proofed.summary_bn === 'object') {
        parsed.summary_bn = { ...parsed.summary_bn, ...proofed.summary_bn };
      }
    }
  } catch {
    // Layer 3 deterministic orthography guarantees compliance below
  }

  // Layer 3: Deterministic Paschimbanga Bangla Akademi orthography map
  parsed.headline_bn = applyBanglaAkademiOrthography(parsed.headline_bn || '');
  parsed.summary_bn = {
    brief: applyBanglaAkademiOrthography(parsed.summary_bn?.brief || ''),
    standard: applyBanglaAkademiOrthography(parsed.summary_bn?.standard || ''),
    detailed: applyBanglaAkademiOrthography(parsed.summary_bn?.detailed || ''),
    what_happened: applyBanglaAkademiOrthography(parsed.summary_bn?.what_happened || ''),
    important_details: applyBanglaAkademiOrthography(parsed.summary_bn?.important_details || ''),
    different_perspectives: applyBanglaAkademiOrthography(parsed.summary_bn?.different_perspectives || ''),
    what_happens_next: applyBanglaAkademiOrthography(parsed.summary_bn?.what_happens_next || ''),
  };

  if (!allowedGenres.includes(parsed.primary_genre)) {
    parsed.primary_genre = allowedGenres[0] || 'Society & Civic Issues';
  }
  parsed.secondary_genres = (parsed.secondary_genres || [])
    .filter((g) => allowedGenres.includes(g) && g !== parsed.primary_genre)
    .slice(0, 2);

  return { briefing: parsed, providerUsed };
}

let ingestionInFlight: Promise<{ ingested: number; flagged: number; errors: string[] }> | null = null;

export async function runLiveRssIngestion(maxStories = 8): Promise<{
  ingested: number;
  flagged: number;
  errors: string[];
}> {
  if (ingestionInFlight) return ingestionInFlight;

  ingestionInFlight = (async () => {
    const errors: string[] = [];
    const sources = (await listSources()).filter((s) => s.is_active && s.legal_status === 'approved');
    const genres = (await listGenres()).filter((g) => g.is_active).map((g) => g.name_en);

    const allItems: RawRssItem[] = [];

    await Promise.all(
      sources.map(async (src) => {
        for (const url of src.direct_rss_urls) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 12000);
          try {
            const resp = await fetch(url, {
              signal: controller.signal,
              headers: {
                'User-Agent': 'CruxlyNewsAggregator/2.0 (+https://cruxly.pages.dev)',
                Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
              },
            });
            if (!resp.ok) {
              throw new Error(`HTTP ${resp.status}`);
            }
            const xml = await resp.text();
            const parsed = parseRssXml(xml, src.name, src.language, src.default_geography);
            allItems.push(...parsed);
            await recordSourceCheck(src.name, true, `Fetched ${parsed.length} items`);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            errors.push(`${src.name}: ${msg}`);
            await recordSourceCheck(src.name, false, msg);
          } finally {
            clearTimeout(timer);
          }
        }
      }),
    );

    if (allItems.length === 0) {
      await upsertHealthCheck('Direct Official RSS Feeds', 'Warning', 'No items returned during live RSS fetch.');
      return { ingested: 0, flagged: 0, errors };
    }

    await upsertHealthCheck(
      'Direct Official RSS Feeds',
      'Healthy',
      `Fetched ${allItems.length} verified clippings across ${sources.length} approved publishers.`,
    );

    const clusters = clusterItems(allItems);
    const editionSlot = getCurrentEditionSlot();
    let ingested = 0;
    let flagged = 0;
    let groqCount = 0;
    let geminiCount = 0;

    const selectedClusters: RawRssItem[][] = [];
    const hindiOnlyClusters: RawRssItem[][] = [];

    for (const c of clusters) {
      const hasNonHindi = c.some((item) => item.language !== 'hi');
      if (!hasNonHindi) {
        hindiOnlyClusters.push(c);
      } else if (selectedClusters.length < maxStories) {
        selectedClusters.push(c);
      }
    }

    for (const cluster of selectedClusters) {
      try {
        const { briefing: synth, providerUsed } = await synthesizeClusterWithFailover(cluster, genres);
        if (providerUsed === 'groq') groqCount += 1;
        else geminiCount += 1;

        const distinctPublishers = new Set(cluster.map((i) => i.sourceName)).size;
        const gate = evaluateSensitiveThreshold(
          synth.headline_en,
          synth.summary_en.brief,
          distinctPublishers,
          synth.is_sensitive,
        );

        const refs: StoryReference[] = cluster.map((item) => ({
          source_name: item.sourceName,
          article_url: item.link,
          hindi_original_headline: item.language === 'hi' ? item.title : null,
        }));

        const saved: StoryRecord = await saveStory({
          headline_en: synth.headline_en,
          headline_bn: hasBengaliScript(synth.headline_bn) ? synth.headline_bn : null,
          primary_genre: synth.primary_genre,
          secondary_genres: synth.secondary_genres,
          geography: synth.geography,
          state_name: synth.geography === 'State' ? synth.state_name || 'West Bengal' : synth.state_name || null,
          edition_slot: editionSlot,
          is_breaking: synth.is_breaking,
          summary_en: {
            ...synth.summary_en,
            sources: Array.from(new Set(cluster.map((c) => c.sourceName))),
          },
          summary_bn: hasBengaliScript(synth.headline_bn) ? synth.summary_bn : null,
          status: gate.status,
          withheld_reason: gate.withheldReason,
          published_at: cluster[0].pubDate,
          references: refs,
        });

        if (saved.status === 'flagged_review') flagged += 1;
        else ingested += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Synthesis failed: ${msg}`);
      }
    }

    for (const hCluster of hindiOnlyClusters.slice(0, 2)) {
      const lead = hCluster[0];
      await saveStory({
        headline_en: lead.title,
        headline_bn: null,
        primary_genre: 'Society & Civic Issues',
        secondary_genres: [],
        geography: lead.defaultGeography,
        state_name: lead.defaultGeography === 'State' ? 'West Bengal' : null,
        edition_slot: editionSlot,
        is_breaking: false,
        summary_en: {
          brief: 'Hindi publisher headline only. Open the original publisher link below to read the full report.',
          standard: 'Per Cruxly editorial policy, Hindi newspaper reports display the original Hindi headline and direct publisher link without automated translation or summarisation.',
          sources: [lead.sourceName],
        },
        summary_bn: null,
        status: 'published',
        withheld_reason: null,
        published_at: lead.pubDate,
        references: [
          {
            source_name: lead.sourceName,
            article_url: lead.link,
            hindi_original_headline: lead.title,
          },
        ],
      });
      ingested += 1;
    }

    await upsertHealthCheck(
      'AI Synthesis (Groq Primary + Gemini Failover)',
      errors.length > 0 && ingested === 0 ? 'Critical' : 'Healthy',
      `Published ${ingested} stories (${flagged} held for 5-source review) — Groq: ${groqCount}, Gemini failover: ${geminiCount}.`,
    );

    return { ingested, flagged, errors };
  })();

  try {
    return await ingestionInFlight;
  } finally {
    ingestionInFlight = null;
  }
}
