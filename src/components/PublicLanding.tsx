import React from 'react';
import { BookOpen, Clock, Globe, Layers, ShieldCheck } from 'lucide-react';
import { formatIstDateline, formatIstTimestamp } from '../lib/api';
import type { StoryRecord } from '../types/cruxly';
import type { LegalDocKey } from './LegalDocumentModal';

interface PublicLandingProps {
  stories: StoryRecord[];
  loading: boolean;
  oauthConfigured: boolean;
  authError: string | null;
  sharedStoryPreview: StoryRecord | null;
  onGoogleSignIn: () => void;
  onPreviewSignIn: (tier: 'super_admin' | 'approved_reader' | 'basic_pending') => void;
  onOpenLegal: (doc: LegalDocKey) => void;
}

const VALUE_ITEMS = [
  { icon: BookOpen, label: 'Intelligent Bilingual News Briefings' },
  { icon: Layers, label: 'Curated from English, Bengali & Hindi Dailies' },
  { icon: Clock, label: 'Available in Morning & Evening Edition' },
  { icon: ShieldCheck, label: 'Multi-Source Cross-Referencing & Clustering' },
  { icon: Globe, label: 'Direct Attribution Links to Original Publishers' },
];

export const PublicLanding: React.FC<PublicLandingProps> = ({
  stories,
  loading,
  oauthConfigured,
  authError,
  sharedStoryPreview,
  onGoogleSignIn,
  onPreviewSignIn,
  onOpenLegal,
}) => {
  const leadStory = sharedStoryPreview || stories[0] || null;
  const secondaryStories = sharedStoryPreview ? stories.filter((s) => s.id !== sharedStoryPreview.id).slice(0, 2) : stories.slice(1, 3);

  return (
    <div className="min-h-screen bg-[#24020A] px-4 py-6 text-[#FBF9F4] md:px-8 lg:px-10">
      <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Exact Screenshot 1 Burgundy & Gold Identity Panel */}
        <aside className="flex flex-col justify-between rounded-md border border-[#D4AF37]/60 bg-[#3C0612] p-6 shadow-xl lg:col-span-5">
          <div>
            {/* Square Gold-Framed Cruxly Emblem */}
            <div className="mx-auto mb-6 w-52 overflow-hidden rounded-lg border-2 border-[#D4AF37] bg-[#0B2545] shadow-lg">
              <img
                src="/assets/aistudio/cruxly_logo_c586d508.jpg"
                alt="Cruxly — Read deeper. Faster."
                className="h-auto w-full object-cover"
              />
            </div>

            {/* 5 Gold-Framed Editorial Value Bars */}
            <div className="space-y-2">
              {VALUE_ITEMS.map(({ icon: Icon, label }) => (
                <div
                  key={label}
                  className="flex items-center gap-2.5 rounded border border-[#D4AF37]/55 bg-[#2B040D]/75 px-3 py-2 text-[12px] leading-snug font-semibold text-[#FBF9F4] sm:px-3.5 sm:text-[13.5px]"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#E5C158] sm:h-4 sm:w-4" />
                  <span>{label}</span>
                </div>
              ))}
            </div>

            {/* Primary Sign in with Google Button */}
            <div className="mt-5">
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="flex w-full items-center justify-center gap-3 rounded border-2 border-[#D4AF37] bg-[#FBF9F4] px-5 py-3 text-[17px] font-bold text-[#1D120A] shadow hover:bg-[#F4F1EA]"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                <span>Sign in with Google</span>
              </button>

              {authError && (
                <p className="mt-2.5 border border-[#E5C158]/60 bg-[#24020A] px-3 py-2 text-xs leading-relaxed text-[#F8E7B4]">
                  {authError}
                </p>
              )}

              {/* Preview Role Access ONLY when Google OAuth secrets are not configured yet */}
              {!oauthConfigured && (
                <div className="mt-3 rounded border border-[#D4AF37]/40 bg-[#24020A]/80 p-3">
                  <p className="text-xs font-semibold tracking-wide text-[#F8E7B4] uppercase">
                    Preview Mode (Google OAuth keys not yet added)
                  </p>
                  <p className="mt-1 text-xs text-[#F4F1EA]/80">
                    Inspect all three access tiers right now before adding your Google OAuth secrets:
                  </p>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => onPreviewSignIn('super_admin')}
                      className="border border-[#D4AF37] bg-[#0B2545] px-2 py-1.5 font-semibold text-[#F8E7B4] hover:bg-[#133560]"
                    >
                      Super Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewSignIn('approved_reader')}
                      className="border border-[#D4AF37]/70 bg-[#3C0612] px-2 py-1.5 font-semibold text-[#FBF9F4] hover:bg-[#560A1B]"
                    >
                      Approved
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewSignIn('basic_pending')}
                      className="border border-[#D4AF37]/50 bg-[#2B040D] px-2 py-1.5 font-semibold text-[#F4F1EA] hover:bg-[#490817]"
                    >
                      Basic Tier
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Credit & 4 Legal Links matching Screenshot 1 */}
          <footer className="mt-6 border-t border-[#D4AF37]/30 pt-4 text-center">
            <p className="text-sm text-[#FBF9F4]">
              Designed &amp; Crafted by:{' '}
              <span className="font-bold text-[#E5C158]">Dr Joydip Chandra</span> | © 2026 Cruxly
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-dashed border-[#D4AF37]/25 pt-3 text-xs text-[#E5C158]">
              <button type="button" onClick={() => onOpenLegal('charter')} className="underline hover:text-[#F8E7B4]">
                Editorial Charter
              </button>
              <span>•</span>
              <button type="button" onClick={() => onOpenLegal('privacy')} className="underline hover:text-[#F8E7B4]">
                Privacy Policy
              </button>
              <span>•</span>
              <button type="button" onClick={() => onOpenLegal('copyright')} className="underline hover:text-[#F8E7B4]">
                Copyright &amp; Terms
              </button>
              <span>•</span>
              <button type="button" onClick={() => onOpenLegal('guidelines')} className="underline hover:text-[#F8E7B4]">
                Reader Guidelines
              </button>
            </div>
          </footer>
        </aside>

        {/* RIGHT COLUMN: Exact Screenshot 1 Archival Newsprint Broadsheet */}
        <main className="rounded-md border-2 border-[#D4AF37] bg-[#FBF9F4] p-6 text-[#1D120A] shadow-2xl md:p-8 lg:col-span-7">
          <header className="border-b-2 border-[#1D120A] pb-3 text-center">
            <div className="flex items-center justify-between text-[11px] font-bold tracking-[0.12em] text-[#4A3A2A] uppercase">
              <span>Digital Broadsheet</span>
              <span>{formatIstDateline()}</span>
            </div>
            <h1 className="font-masthead-statesman mt-1.5 text-[42px] leading-none font-bold tracking-normal text-[#7A1C24] md:text-[52px]">
              The Cruxly
            </h1>
            <p className="mt-1 text-sm italic text-[#4A3A2A]">
              Front-Page Briefings • Sign in with Google for English Desk &amp; Approved Bilingual Editions
            </p>
          </header>

          {sharedStoryPreview && (
            <div className="mt-4 border border-[#7A1C24]/40 bg-[#EFE9DA] px-4 py-2.5 text-sm text-[#2B1E12]">
              <strong className="text-[#7A1C24]">Shared Story Preview:</strong> Sign in with Google to read the full briefing and return straight to this dispatch.
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-base italic text-[#4A3A2A]">
              Typesetting latest live official RSS dispatches...
            </div>
          ) : !leadStory ? (
            <div className="py-14 text-center">
              <p className="font-editorial text-xl font-bold text-[#3C0612]">
                First Live Edition Preparing
              </p>
              <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-[#4A3A2A]">
                Cruxly is fetching live articles from our verified official publisher RSS feeds and synthesising bilingual briefings. Sign in or refresh shortly to read today’s edition.
              </p>
            </div>
          ) : (
            <div className="mt-5">
              {/* Lead Front-Page Dispatch */}
              <article className="border-b border-[#C8BFA8] pb-6">
                <p className="text-xs font-bold tracking-[0.1em] text-[#7A1C24] uppercase">
                  {leadStory.primary_genre} • {leadStory.geography}
                  {leadStory.state_name ? ` (${leadStory.state_name})` : ''}
                </p>
                <h2 className="font-editorial mt-2 text-3xl leading-tight font-extrabold text-[#1D120A] md:text-[34px]">
                  {leadStory.headline_en}
                </h2>
                <p className="mt-2 text-xs italic text-[#5C4B3B]">
                  {formatIstTimestamp(leadStory.published_at)}
                </p>
                <p className="mt-3 text-[16px] leading-relaxed text-[#2B1E12]">
                  {leadStory.summary_en.brief}
                </p>
              </article>

              {/* Secondary 2-Column Broadsheet Briefs */}
              {secondaryStories.length > 0 && (
                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 md:divide-x md:divide-[#C8BFA8]">
                  {secondaryStories.map((story, idx) => (
                    <article key={story.id} className={idx === 1 ? 'md:pl-6' : ''}>
                      <p className="text-xs font-bold tracking-[0.1em] text-[#7A1C24] uppercase">
                        {story.primary_genre}
                      </p>
                      <h3 className="font-editorial mt-1.5 text-xl leading-snug font-bold text-[#1D120A]">
                        {story.headline_en}
                      </h3>
                      <p className="mt-1.5 text-xs italic text-[#5C4B3B]">
                        {story.geography} • {formatIstTimestamp(story.published_at)}
                      </p>
                      <p className="mt-2.5 text-[15px] leading-relaxed text-[#2B1E12]">
                        {story.summary_en.brief}
                      </p>
                    </article>
                  ))}
                </div>
              )}

              <div className="mt-6 border-t border-[#C8BFA8] pt-4 text-center text-xs text-[#5C4B3B]">
                Basic English views open immediately on Google Sign-In. Admin approval unlocks West Bengal Bengali &amp; Bilingual editions, 90-day Archive, Saved News, and Personalisation.
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
