import type { SavedLocalStory, StoryRecord } from '../types/cruxly';

const STORAGE_PREFIX = 'cruxly_saved_v1:';

function storageKey(email: string): string {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase()}`;
}

export function loadSavedStories(email: string): SavedLocalStory[] {
  if (!email) return [];
  try {
    const raw = window.localStorage.getItem(storageKey(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedLocalStory[];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => b.saved_at.localeCompare(a.saved_at));
  } catch {
    return [];
  }
}

export function saveStoryLocally(email: string, story: StoryRecord): SavedLocalStory[] {
  const existing = loadSavedStories(email);
  const filtered = existing.filter((item) => item.story_id !== story.id);
  const entry: SavedLocalStory = {
    story_id: story.id,
    headline_en: story.headline_en,
    headline_bn: story.headline_bn ?? null,
    primary_genre: story.primary_genre,
    geography: story.geography,
    state_name: story.state_name ?? null,
    published_at: story.published_at,
    expires_at: story.expires_at,
    saved_at: new Date().toISOString(),
    references: story.references || [],
  };
  const next = [entry, ...filtered];
  window.localStorage.setItem(storageKey(email), JSON.stringify(next));
  return next;
}

export function removeSavedStoryLocally(email: string, storyId: string): SavedLocalStory[] {
  const next = loadSavedStories(email).filter((item) => item.story_id !== storyId);
  window.localStorage.setItem(storageKey(email), JSON.stringify(next));
  return next;
}

export function isStorySavedLocally(saved: SavedLocalStory[], storyId: string): boolean {
  return saved.some((item) => item.story_id === storyId);
}

export function isSavedStoryExpired(item: SavedLocalStory): boolean {
  const exp = Date.parse(item.expires_at);
  return !Number.isNaN(exp) && exp <= Date.now();
}

export function exportSavedStoriesJson(email: string): string {
  const items = loadSavedStories(email);
  return JSON.stringify(
    {
      schema: 'cruxly_saved_v1',
      exported_at: new Date().toISOString(),
      reader: email.toLowerCase(),
      items,
    },
    null,
    2,
  );
}

export function importSavedStoriesJson(email: string, jsonText: string): SavedLocalStory[] {
  const parsed = JSON.parse(jsonText) as { items?: SavedLocalStory[] } | SavedLocalStory[];
  const incoming = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
  const current = loadSavedStories(email);
  const byId = new Map<string, SavedLocalStory>();
  for (const item of [...current, ...incoming]) {
    if (item && typeof item.story_id === 'string' && typeof item.headline_en === 'string') {
      byId.set(item.story_id, item);
    }
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.saved_at.localeCompare(a.saved_at));
  window.localStorage.setItem(storageKey(email), JSON.stringify(merged));
  return merged;
}
