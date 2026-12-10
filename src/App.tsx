import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AdminConsole } from './components/AdminConsole';
import { FilterRibbon, type FeedFilterState } from './components/FilterRibbon';
import { LegalDocumentModal, type LegalDocKey } from './components/LegalDocumentModal';
import { MastheadBanner, type ActivePortalSection } from './components/MastheadBanner';
import { PreferencesView } from './components/PreferencesView';
import { PublicLanding } from './components/PublicLanding';
import { SavedNewsTable } from './components/SavedNewsTable';
import { StoryCard } from './components/StoryCard';
import { StoryDetailModal } from './components/StoryDetailModal';
import { api, setFallbackSessionToken } from './lib/api';
import {
  importSavedStoriesJson,
  isStorySavedLocally,
  loadSavedStories,
  removeSavedStoryLocally,
  saveStoryLocally,
} from './lib/savedNews';
import type {
  AuthSessionPayload,
  GenreRecord,
  SavedLocalStory,
  StoryRecord,
  SummaryLength,
  UserPreferences,
} from './types/cruxly';

const INITIAL_FILTERS: FeedFilterState = {
  edition: 'all',
  readingMode: 'bilingual',
  summaryLength: 'standard',
  geography: 'all',
  genre: 'all',
  source: 'all',
  keyword: '',
  dateFrom: '',
  dateTo: '',
};

function getInitialStoryIdFromPath(): string | null {
  const match = window.location.pathname.match(/^\/story\/([a-zA-Z0-9-]+)$/);
  return match ? match[1] : null;
}

export default function App() {
  const [session, setSession] = useState<AuthSessionPayload | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [publicStories, setPublicStories] = useState<StoryRecord[]>([]);
  const [sharedStoryPreview, setSharedStoryPreview] = useState<StoryRecord | null>(null);

  const [genres, setGenres] = useState<GenreRecord[]>([]);
  const [sourceNames, setSourceNames] = useState<string[]>([]);

  const [activeSection, setActiveSection] = useState<ActivePortalSection>('feed');
  const [filters, setFilters] = useState<FeedFilterState>(INITIAL_FILTERS);
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [totalStories, setTotalStories] = useState(0);
  const [feedLoading, setFeedLoading] = useState(false);

  const [savedStories, setSavedStories] = useState<SavedLocalStory[]>([]);
  const [selectedStory, setSelectedStory] = useState<StoryRecord | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDocKey | null>(null);

  const [hasNewUpdates, setHasNewUpdates] = useState(false);
  const latestMarkerRef = useRef<string | null>(null);

  const user = session?.user || null;
  const preferences = session?.preferences || null;
  const isApproved = Boolean(user && (user.account_status === 'approved' || user.is_super_admin));
  const hasAdminAccess = Boolean(
    user &&
      (user.is_super_admin ||
        user.roles.some((r) => r !== 'reader')),
  );

  const hydrateAll = useCallback(async () => {
    try {
      const [sess, meta, pub] = await Promise.all([
        api.getSession(),
        api.getMeta(),
        api.getPublicFrontpage(),
      ]);
      setSession(sess);
      setGenres(meta.genres);
      setSourceNames(meta.sources.filter((s) => s.is_active).map((s) => s.name));
      setPublicStories(pub.stories);

      if (sess.user) {
        const approved = sess.user.account_status === 'approved' || sess.user.is_super_admin;
        setSavedStories(loadSavedStories(sess.user.email));
        if (sess.preferences) {
          setFilters((prev) => ({
            ...prev,
            readingMode: approved ? sess.preferences!.preferred_language : 'en',
            summaryLength:
              !approved && sess.preferences!.default_summary_length === 'detailed'
                ? 'standard'
                : sess.preferences!.default_summary_length,
          }));
        }
      }

      const deepLinkId = getInitialStoryIdFromPath();
      if (deepLinkId) {
        try {
          const detail = await api.getStory(deepLinkId);
          if (sess.user) {
            setSelectedStory(detail.story);
          } else {
            setSharedStoryPreview(detail.story);
          }
        } catch {
          // Ignore invalid/expired deep-link ID
        }
      }
    } catch (err) {
      console.error('Failed to bootstrap Cruxly:', err);
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    void hydrateAll();
  }, [hydrateAll]);

  useEffect(() => {
    if (activeSection === 'preferences' || activeSection === 'feed') {
      api
        .getMeta()
        .then((meta) => {
          setGenres(meta.genres);
          setSourceNames(meta.sources.filter((s) => s.is_active).map((s) => s.name));
        })
        .catch(() => {
          // Keep existing metadata
        });
    }
  }, [activeSection]);

  // Listen for Google OAuth popup postMessage completion
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: string; returnTo?: string; error?: string; sessionToken?: string | null } | null;
      if (!data?.type) return;
      if (data.type === 'CRUXLY_OAUTH_SUCCESS') {
        setAuthError(null);
        if (data.sessionToken) {
          setFallbackSessionToken(data.sessionToken);
        }
        if (data.returnTo && data.returnTo.startsWith('/story/')) {
          window.history.replaceState({}, '', data.returnTo);
        }
        void hydrateAll();
      } else if (data.type === 'CRUXLY_OAUTH_ERROR') {
        setAuthError(data.error || 'Google Sign-In failed. Please try again.');
      }
    }
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [hydrateAll]);

  const fetchFeed = useCallback(async () => {
    if (!user) return;
    setFeedLoading(true);
    try {
      const res = await api.listStories({
        edition: filters.edition,
        geography: filters.geography,
        genre: filters.genre,
        source: filters.source,
        keyword: filters.keyword,
        dateFrom: isApproved ? filters.dateFrom : undefined,
        dateTo: isApproved ? filters.dateTo : undefined,
        limit: 40,
      });
      setStories(res.stories);
      setTotalStories(res.total);
      if (res.stories[0]?.id) {
        latestMarkerRef.current = res.stories[0].id;
      }
      setHasNewUpdates(false);
    } catch (err) {
      console.error('Feed fetch error:', err);
    } finally {
      setFeedLoading(false);
    }
  }, [user, isApproved, filters.edition, filters.geography, filters.genre, filters.source, filters.keyword, filters.dateFrom, filters.dateTo]);

  useEffect(() => {
    if (user) {
      void fetchFeed();
    }
  }, [user, fetchFeed]);

  // Non-disruptive polling every 4 minutes (Neon scale-to-zero friendly)
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(async () => {
      try {
        const marker = await api.getLatestMarker();
        if (marker.latestId && latestMarkerRef.current && marker.latestId !== latestMarkerRef.current) {
          setHasNewUpdates(true);
        }
      } catch {
        // Ignore transient offline polls
      }
    }, 4 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [user]);

  // Apply reader personalisation sorting (High -> Medium -> Low genre priorities + excluded newspapers)
  const personalizedStories = useMemo(() => {
    if (!isApproved || !preferences) return stories;
    const excluded = new Set((preferences.excluded_sources || []).map((s) => s.toLowerCase()));
    const filtered = stories.filter((story) => {
      if (excluded.size === 0 || story.references.length === 0) return true;
      return !story.references.every((r) => excluded.has(r.source_name.toLowerCase()));
    });

    const rankWeight = (genreName: string) => {
      const level = preferences.genre_priorities?.[genreName] || 'Medium';
      return level === 'High' ? 0 : level === 'Medium' ? 1 : 2;
    };

    return [...filtered].sort((a, b) => {
      if (a.is_breaking !== b.is_breaking) return Number(b.is_breaking) - Number(a.is_breaking);
      const rankDiff = rankWeight(a.primary_genre) - rankWeight(b.primary_genre);
      if (rankDiff !== 0) return rankDiff;
      return b.published_at.localeCompare(a.published_at);
    });
  }, [stories, isApproved, preferences]);

  async function handleGoogleSignIn() {
    setAuthError(null);
    try {
      const returnTo = window.location.pathname.startsWith('/story/') ? window.location.pathname : '/';
      const { url, startUrl } = await api.getOAuthUrl(returnTo);
      const target = startUrl || url;
      const popup = window.open(target, 'cruxly_google_oauth', 'width=540,height=660,menubar=no,toolbar=no');
      if (!popup) {
        setAuthError('Your browser blocked the sign-in popup. Please allow popups for this site and click Sign in with Google again.');
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in AI Studio Secrets.',
      );
    }
  }

  async function handlePreviewSignIn(tier: 'super_admin' | 'approved_reader' | 'basic_pending') {
    setAuthError(null);
    try {
      await api.previewSignIn(tier);
      await hydrateAll();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Preview sign-in failed.');
    }
  }

  async function handleLogout() {
    setFallbackSessionToken(null);
    await api.logout();
    setSelectedStory(null);
    setActiveSection('feed');
    window.history.replaceState({}, '', '/');
    await hydrateAll();
  }

  function handleToggleSave(story: StoryRecord) {
    if (!user || !isApproved) return;
    if (isStorySavedLocally(savedStories, story.id)) {
      setSavedStories(removeSavedStoryLocally(user.email, story.id));
    } else {
      setSavedStories(saveStoryLocally(user.email, story));
    }
  }

  async function handleOpenSavedStoryId(storyId: string) {
    try {
      const res = await api.getStory(storyId);
      setSelectedStory(res.story);
      window.history.replaceState({}, '', `/story/${storyId}`);
    } catch {
      // Expired stories stay readable via direct publisher links in the table
    }
  }

  function handleOpenStory(story: StoryRecord) {
    setSelectedStory(story);
    window.history.replaceState({}, '', `/story/${story.id}`);
  }

  function handleCloseStory() {
    setSelectedStory(null);
    if (window.location.pathname.startsWith('/story/')) {
      window.history.replaceState({}, '', '/');
    }
  }

  async function handleSavePreferences(patch: Partial<UserPreferences>) {
    const res = await api.savePreferences(patch);
    setSession((prev) =>
      prev
        ? {
            ...prev,
            user: prev.user ? { ...prev.user, onboarding_completed: true } : null,
            preferences: res.preferences,
          }
        : prev,
    );
    setFilters((prev) => ({
      ...prev,
      readingMode: res.preferences.preferred_language,
      summaryLength: res.preferences.default_summary_length,
    }));
  }

  async function handleDismissOnboarding() {
    await api.completeOnboarding();
    setSession((prev) =>
      prev && prev.user ? { ...prev, user: { ...prev.user, onboarding_completed: true } } : prev,
    );
  }

  function effectiveSummaryLengthFor(genreName: string): SummaryLength {
    if (isApproved && preferences?.category_length_overrides?.[genreName]) {
      return preferences.category_length_overrides[genreName];
    }
    return filters.summaryLength;
  }

  if (bootLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#24020A] text-[#F8E7B4]">
        <div className="border border-[#D4AF37] bg-[#3C0612] px-8 py-6 text-center">
          <p className="font-editorial text-2xl font-bold text-[#E5C158]">Cruxly</p>
          <p className="mt-1 text-sm italic">Read deeper. Faster.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <PublicLanding
          stories={publicStories}
          loading={bootLoading}
          oauthConfigured={Boolean(session?.oauthConfigured)}
          authError={authError}
          sharedStoryPreview={sharedStoryPreview}
          onGoogleSignIn={handleGoogleSignIn}
          onPreviewSignIn={handlePreviewSignIn}
          onOpenLegal={setLegalDoc}
        />
        <LegalDocumentModal docKey={legalDoc} onClose={() => setLegalDoc(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F1EA] pb-12 text-[#1D120A]">
      <MastheadBanner
        user={user}
        activeSection={activeSection}
        savedCount={savedStories.length}
        isApproved={isApproved}
        hasAdminAccess={hasAdminAccess}
        onSelectSection={setActiveSection}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-[1380px] px-4 md:px-8">
        {/* Tier Notice for Basic Signed-In Google Users (Non-Blocking) */}
        {!isApproved && (
          <div className="mt-4 border-l-4 border-[#7A1C24] border-y border-r border-y-[#C8BFA8] border-r-[#C8BFA8] bg-[#FBF9F4] px-4 py-3 text-sm text-[#2B1E12]">
            <strong className="text-[#7A1C24]">Basic English Portal Active:</strong> You have immediate access to Live, Morning, and Evening English headlines, Brief &amp; Standard summaries, search, and direct publisher links. Your account is awaiting administrator approval to unlock West Bengal Bengali &amp; Bilingual reports, Detailed summaries, 90-day Archive search, Saved News, and Personalisation.
          </div>
        )}

        {/* First-Login Onboarding Prompt for Approved Users */}
        {isApproved && !user.onboarding_completed && activeSection === 'feed' && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#D4AF37] bg-[#0B2545] px-5 py-3.5 text-[#FBF9F4]">
            <div>
              <p className="font-editorial text-lg font-bold text-[#E5C158]">
                Make your news feed more personal
              </p>
              <p className="text-xs text-[#F4F1EA]">
                Set your preferred Indian state, Bengali or Bilingual default view, and High/Medium/Low genre priorities.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('preferences')}
                className="border border-[#D4AF37] bg-[#E5C158] px-3.5 py-1.5 text-xs font-bold text-[#1D120A] hover:bg-[#F8E7B4]"
              >
                Personalise Now
              </button>
              <button
                type="button"
                onClick={handleDismissOnboarding}
                className="border border-[#F8E7B4]/40 px-3 py-1.5 text-xs font-bold text-[#F8E7B4] hover:bg-[#133560]"
              >
                Skip for Now
              </button>
            </div>
          </div>
        )}

        {/* Non-Disruptive "New news available" Refresh Prompt */}
        {hasNewUpdates && activeSection === 'feed' && (
          <div className="mt-4 flex items-center justify-between border border-[#D4AF37] bg-[#3C0612] px-4 py-2.5 text-sm text-[#F8E7B4]">
            <span>New consolidated briefings have been published to the newsroom.</span>
            <button
              type="button"
              onClick={() => void fetchFeed()}
              className="inline-flex items-center gap-1.5 border border-[#D4AF37] bg-[#E5C158] px-3 py-1 text-xs font-bold text-[#1D120A]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Load New Stories</span>
            </button>
          </div>
        )}

        {activeSection === 'feed' && (
          <>
            <FilterRibbon
              filters={filters}
              genres={genres}
              sourceNames={sourceNames}
              isApproved={isApproved}
              totalCount={totalStories}
              shownCount={personalizedStories.length}
              savedCount={savedStories.length}
              onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
              onReset={() =>
                setFilters({
                  ...INITIAL_FILTERS,
                  readingMode: isApproved ? preferences?.preferred_language || 'bilingual' : 'en',
                  summaryLength:
                    !isApproved && preferences?.default_summary_length === 'detailed'
                      ? 'standard'
                      : preferences?.default_summary_length || 'standard',
                })
              }
              onOpenSavedTab={() => setActiveSection('saved')}
            />

            <section className="mt-5 space-y-4">
              {feedLoading ? (
                <div className="border border-[#C8BFA8] bg-[#FBF9F4] p-12 text-center text-sm italic text-[#5C4B3B]">
                  Loading consolidated broadsheet briefings...
                </div>
              ) : personalizedStories.length === 0 ? (
                <div className="border border-[#C8BFA8] bg-[#FBF9F4] p-12 text-center">
                  <p className="font-editorial text-xl font-bold text-[#3C0612]">No Matching Briefings</p>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4A3A2A]">
                    {totalStories === 0
                      ? 'The newsroom is compiling live official RSS stories. If you are an administrator, open the Admin Console and click “Run Live RSS + Gemini Sync” to pull fresh dispatches immediately.'
                      : 'Try broadening your Geography, Genre, Newspaper, or Archive Date filters.'}
                  </p>
                </div>
              ) : (
                personalizedStories.map((story) => (
                  <StoryCard
                    key={story.id}
                    story={story}
                    readingMode={filters.readingMode}
                    summaryLength={effectiveSummaryLengthFor(story.primary_genre)}
                    isApproved={isApproved}
                    isSaved={isStorySavedLocally(savedStories, story.id)}
                    onOpenDetail={handleOpenStory}
                    onToggleSave={handleToggleSave}
                  />
                ))
              )}
            </section>
          </>
        )}

        {activeSection === 'saved' && (
          <SavedNewsTable
            userEmail={user.email}
            isApproved={isApproved}
            items={savedStories}
            onOpenStoryId={handleOpenSavedStoryId}
            onRemove={(storyId) => setSavedStories(removeSavedStoryLocally(user.email, storyId))}
            onImportJson={(text) => setSavedStories(importSavedStoriesJson(user.email, text))}
          />
        )}

        {activeSection === 'preferences' && preferences && (
          <PreferencesView
            preferences={preferences}
            genres={genres}
            sourceNames={sourceNames}
            isApproved={isApproved}
            onSave={handleSavePreferences}
          />
        )}

        {activeSection === 'admin' && hasAdminAccess && (
          <AdminConsole
            currentUser={user}
            onNewsIngested={() => {
              void fetchFeed();
              void api.getMeta().then((meta) => {
                setGenres(meta.genres);
                setSourceNames(meta.sources.filter((s) => s.is_active).map((s) => s.name));
              });
            }}
          />
        )}
      </main>

      {/* Broadsheet Footer */}
      <footer className="mx-auto mt-12 max-w-[1380px] border-t-2 border-[#3C0612] px-4 pt-5 text-center text-xs text-[#4A3A2A] md:px-8">
        <p className="font-bold text-[#2B1E12]">
          Designed &amp; Crafted by: <span className="text-[#7A1C24]">Dr Joydip Chandra</span> | © 2026 Cruxly — Read deeper. Faster.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[#0B2545]">
          <button type="button" onClick={() => setLegalDoc('charter')} className="underline hover:text-[#7A1C24]">
            Editorial Charter
          </button>
          <span>•</span>
          <button type="button" onClick={() => setLegalDoc('privacy')} className="underline hover:text-[#7A1C24]">
            Privacy Policy
          </button>
          <span>•</span>
          <button type="button" onClick={() => setLegalDoc('copyright')} className="underline hover:text-[#7A1C24]">
            Copyright &amp; Terms
          </button>
          <span>•</span>
          <button type="button" onClick={() => setLegalDoc('guidelines')} className="underline hover:text-[#7A1C24]">
            Reader Guidelines
          </button>
        </div>
      </footer>

      <StoryDetailModal
        story={selectedStory}
        readingMode={filters.readingMode}
        summaryLength={selectedStory ? effectiveSummaryLengthFor(selectedStory.primary_genre) : filters.summaryLength}
        isApproved={isApproved}
        isSaved={selectedStory ? isStorySavedLocally(savedStories, selectedStory.id) : false}
        onClose={handleCloseStory}
        onToggleSave={handleToggleSave}
        onSelectRelated={handleOpenStory}
      />

      <LegalDocumentModal docKey={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
