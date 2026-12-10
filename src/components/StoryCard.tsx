import React from 'react';
import { Bookmark, BookmarkCheck, ChevronRight, Share2 } from 'lucide-react';
import { buildWhatsAppShareUrl, formatIstTimestamp } from '../lib/api';
import type { ReadingMode, StoryRecord, SummaryLength } from '../types/cruxly';

interface StoryCardProps {
  story: StoryRecord;
  readingMode: ReadingMode;
  summaryLength: SummaryLength;
  isApproved: boolean;
  isSaved: boolean;
  onOpenDetail: (story: StoryRecord) => void;
  onToggleSave: (story: StoryRecord) => void;
}

export const StoryCard: React.FC<StoryCardProps> = ({
  story,
  readingMode,
  summaryLength,
  isApproved,
  isSaved,
  onOpenDetail,
  onToggleSave,
}) => {
  const effectiveMode: ReadingMode = isApproved ? readingMode : 'en';
  const effectiveLength: SummaryLength =
    !isApproved && summaryLength === 'detailed' ? 'standard' : summaryLength;

  const enText =
    effectiveLength === 'brief'
      ? story.summary_en.brief
      : effectiveLength === 'detailed' && story.summary_en.detailed
        ? story.summary_en.detailed
        : story.summary_en.standard || story.summary_en.brief;

  const bnBodyFallback =
    story.summary_bn?.standard ||
    story.summary_bn?.brief ||
    story.summary_bn?.detailed ||
    story.summary_bn?.what_happened ||
    story.summary_bn?.important_details ||
    '';

  const bnAvailable = Boolean(isApproved && story.headline_bn && bnBodyFallback.trim());
  const bnText = bnAvailable
    ? effectiveLength === 'brief'
      ? story.summary_bn?.brief || bnBodyFallback
      : effectiveLength === 'detailed' && story.summary_bn?.detailed
        ? story.summary_bn.detailed
        : story.summary_bn?.standard || bnBodyFallback
    : '';

  const showBilingual = effectiveMode === 'bilingual' && bnAvailable;
  const showBnOnly = effectiveMode === 'bn' && bnAvailable;

  return (
    <article className="border border-[#C8BFA8] bg-[#FBF9F4] p-5 shadow-xs">
      {/* Unboxed Broadsheet Metadata Line (No Pill Sandwiches) */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#EFE9DA] pb-2">
        <div className="text-xs font-bold tracking-[0.09em] text-[#7A1C24] uppercase">
          {story.is_breaking && <span className="mr-2 bg-[#3C0612] px-1.5 py-0.5 text-[#E5C158]">BREAKING</span>}
          <span>{story.primary_genre}</span>
          <span className="mx-1.5 text-[#8B7D6B]">•</span>
          <span>
            {story.geography}
            {story.state_name ? ` (${story.state_name})` : ''}
          </span>
          <span className="mx-1.5 text-[#8B7D6B]">•</span>
          <span className="text-[#0B2545]">{story.edition_slot}</span>
        </div>
        <time className="text-xs italic text-[#5C4B3B]">{formatIstTimestamp(story.published_at)}</time>
      </div>

      {/* Main Content: Side-by-Side Bilingual, English, or Bengali */}
      {showBilingual ? (
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:divide-x md:divide-[#E5DEC9]">
          <div>
            <h2
              onClick={() => onOpenDetail(story)}
              className="font-editorial cursor-pointer text-[23px] leading-snug font-bold text-[#1D120A] hover:text-[#7A1C24]"
            >
              {story.headline_en}
            </h2>
            <p className="mt-2.5 text-[15.5px] leading-relaxed text-[#2B1E12]">{enText}</p>
          </div>
          <div className="md:pl-6">
            <h2
              onClick={() => onOpenDetail(story)}
              lang="bn"
              className="font-bengali cursor-pointer text-[22px] leading-snug font-bold text-[#1D120A] hover:text-[#7A1C24]"
            >
              {story.headline_bn}
            </h2>
            <p lang="bn" className="font-bengali mt-2.5 text-[15.5px] leading-relaxed text-[#2B1E12]">
              {bnText}
            </p>
          </div>
        </div>
      ) : showBnOnly ? (
        <div className="mt-4">
          <h2
            onClick={() => onOpenDetail(story)}
            lang="bn"
            className="font-bengali cursor-pointer text-[24px] leading-snug font-bold text-[#1D120A] hover:text-[#7A1C24]"
          >
            {story.headline_bn}
          </h2>
          <p lang="bn" className="font-bengali mt-2.5 text-[16px] leading-relaxed text-[#2B1E12]">
            {bnText}
          </p>
        </div>
      ) : (
        <div className="mt-4">
          <h2
            onClick={() => onOpenDetail(story)}
            className="font-editorial cursor-pointer text-[24px] leading-snug font-bold text-[#1D120A] hover:text-[#7A1C24]"
          >
            {story.headline_en}
          </h2>
          <p className="mt-2.5 text-[16px] leading-relaxed text-[#2B1E12]">{enText}</p>
        </div>
      )}

      {/* Footer Actions */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE9DA] pt-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#5C4B3B]">
          <button
            type="button"
            onClick={() => onOpenDetail(story)}
            className="inline-flex items-center gap-1 border border-[#3C0612] bg-[#3C0612] px-3 py-1.5 text-xs font-bold text-[#F8E7B4] hover:bg-[#560A1B]"
          >
            <span>Read Full Report</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          <span>
            {story.references.length}{' '}
            {story.references.length === 1 ? 'verified publisher link' : 'verified publisher links'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isApproved && (
            <>
              <button
                type="button"
                onClick={() => onToggleSave(story)}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-bold ${
                  isSaved
                    ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]'
                    : 'border-[#C8BFA8] bg-[#F4F1EA] text-[#2B1E12] hover:bg-[#EFE9DA]'
                }`}
              >
                {isSaved ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>

              <a
                href={buildWhatsAppShareUrl(story, effectiveMode)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 border border-[#C8BFA8] bg-[#F4F1EA] px-3 py-1.5 text-xs font-bold text-[#2B1E12] hover:bg-[#EFE9DA]"
              >
                <Share2 className="h-3.5 w-3.5 text-[#7A1C24]" />
                <span>WhatsApp</span>
              </a>
            </>
          )}
        </div>
      </div>
    </article>
  );
};
