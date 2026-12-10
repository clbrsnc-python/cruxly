import React, { useEffect, useState } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Flag, Share2, X } from 'lucide-react';
import { api, buildWhatsAppShareUrl, formatIstTimestamp } from '../lib/api';
import type { IssueType, ReadingMode, StoryRecord, SummaryLength } from '../types/cruxly';

interface StoryDetailModalProps {
  story: StoryRecord | null;
  readingMode: ReadingMode;
  summaryLength: SummaryLength;
  isApproved: boolean;
  isSaved: boolean;
  onClose: () => void;
  onToggleSave: (story: StoryRecord) => void;
  onSelectRelated: (story: StoryRecord) => void;
}

const ISSUE_OPTIONS: Array<{ value: IssueType; label: string }> = [
  { value: 'incorrect_facts', label: 'Incorrect facts' },
  { value: 'misleading_summary', label: 'Misleading summary' },
  { value: 'inappropriate_image', label: 'Inappropriate image' },
  { value: 'broken_source_links', label: 'Broken source links' },
  { value: 'other', label: 'Other' },
];

export const StoryDetailModal: React.FC<StoryDetailModalProps> = ({
  story,
  readingMode,
  summaryLength,
  isApproved,
  isSaved,
  onClose,
  onToggleSave,
  onSelectRelated,
}) => {
  const [depth, setDepth] = useState<SummaryLength>(summaryLength);
  const [related, setRelated] = useState<StoryRecord[]>([]);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueType, setIssueType] = useState<IssueType>('incorrect_facts');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueFeedback, setIssueFeedback] = useState<string | null>(null);
  const [submittingIssue, setSubmittingIssue] = useState(false);

  const [hydratedStory, setHydratedStory] = useState<StoryRecord | null>(story);

  useEffect(() => {
    setHydratedStory(story);
  }, [story]);

  useEffect(() => {
    setDepth(!isApproved && summaryLength === 'detailed' ? 'standard' : summaryLength);
  }, [summaryLength, isApproved, story?.id]);

  useEffect(() => {
    if (!story) return;
    setShowIssueForm(false);
    setIssueFeedback(null);
    setIssueDesc('');
    api
      .getRelatedStories(story.id)
      .then((res) => setRelated(res.stories || []))
      .catch(() => setRelated([]));

    if (!story.references || story.references.length === 0) {
      api
        .getStory(story.id)
        .then((res) => {
          if (res.story && res.story.id === story.id) {
            setHydratedStory(res.story);
          }
        })
        .catch(() => {
          // Keep current story object
        });
    }
  }, [story?.id]);

  const activeStory = hydratedStory && story && hydratedStory.id === story.id ? hydratedStory : story;
  if (!activeStory) return null;

  const effectiveMode: ReadingMode = isApproved ? readingMode : 'en';
  const bnFallback =
    activeStory.summary_bn?.standard ||
    activeStory.summary_bn?.brief ||
    activeStory.summary_bn?.detailed ||
    activeStory.summary_bn?.what_happened ||
    activeStory.summary_bn?.important_details ||
    '';
  const hasBn = Boolean(isApproved && activeStory.headline_bn && bnFallback.trim());

  const activeEn =
    depth === 'brief'
      ? activeStory.summary_en.brief || activeStory.summary_en.standard || activeStory.summary_en.what_happened || ''
      : depth === 'detailed' && activeStory.summary_en.detailed
        ? activeStory.summary_en.detailed
        : activeStory.summary_en.standard || activeStory.summary_en.brief || activeStory.summary_en.what_happened || '';

  const activeBn = hasBn
    ? depth === 'brief'
      ? activeStory.summary_bn?.brief || bnFallback
      : depth === 'detailed' && activeStory.summary_bn?.detailed
        ? activeStory.summary_bn.detailed
        : activeStory.summary_bn?.standard || bnFallback
    : '';

  async function handleSubmitIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!story) return;
    setSubmittingIssue(true);
    setIssueFeedback(null);
    try {
      await api.reportIssue({
        story_id: story.id,
        issue_type: issueType,
        description: issueDesc,
      });
      setIssueFeedback('Thank you. Your report has been logged for editorial review.');
      setIssueDesc('');
    } catch (err) {
      setIssueFeedback(err instanceof Error ? err.message : 'Unable to submit issue.');
    } finally {
      setSubmittingIssue(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={activeStory.headline_en}
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto border-2 border-[#D4AF37] bg-[#FBF9F4] text-[#1D120A] shadow-2xl">
        {/* Top Editorial Masthead Strip */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#D4AF37]/60 bg-[#3C0612] px-5 py-3 text-[#FBF9F4]">
          <div className="text-xs font-bold tracking-[0.1em] text-[#F8E7B4] uppercase">
            {activeStory.primary_genre} • {activeStory.geography}
            {activeStory.state_name ? ` (${activeStory.state_name})` : ''} • {activeStory.edition_slot} edition
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#D4AF37]/60 bg-[#24020A] p-1 text-[#F8E7B4] hover:bg-[#560A1B]"
            aria-label="Close report"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-6 md:p-8">
          {/* 1 & 2. Headlines + IST Date & Timestamp */}
          <header className="border-b border-[#C8BFA8] pb-4">
            <div className={effectiveMode === 'bilingual' && hasBn ? 'grid grid-cols-1 gap-6 md:grid-cols-2' : ''}>
              {effectiveMode !== 'bn' || !hasBn ? (
                <h1 className="font-editorial text-2xl leading-tight font-extrabold text-[#1D120A] md:text-3xl">
                  {activeStory.headline_en}
                </h1>
              ) : null}
              {hasBn && effectiveMode !== 'en' && (
                <h2 lang="bn" className="font-bengali text-2xl leading-snug font-bold text-[#1D120A] md:text-[26px]">
                  {activeStory.headline_bn}
                </h2>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4B3B]">
              <span>
                Published: <strong>{formatIstTimestamp(activeStory.published_at)}</strong>
                {activeStory.updated_at && ` • Updated: ${formatIstTimestamp(activeStory.updated_at)}`}
              </span>
              <div className="inline-flex border border-[#C8BFA8] bg-[#F4F1EA]">
                {(['brief', 'standard', 'detailed'] as const).map((lvl) => {
                  const locked = lvl === 'detailed' && !isApproved;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={locked}
                      onClick={() => setDepth(lvl)}
                      className={`px-2.5 py-1 text-xs font-bold capitalize ${
                        depth === lvl
                          ? 'bg-[#0B2545] text-[#F8E7B4]'
                          : locked
                            ? 'cursor-not-allowed text-[#8B7D6B]'
                            : 'text-[#2B1E12] hover:bg-[#EFE9DA]'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>
          </header>

          {/* 3. Optional Verified Image (only if publisher-safe URL + attribution exist) */}
          {activeStory.image_url && (
            <figure className="border border-[#C8BFA8] bg-[#EFE9DA] p-2">
              <img src={activeStory.image_url} alt={activeStory.headline_en} className="max-h-80 w-full object-cover" />
              {(activeStory.image_credit || activeStory.image_license) && (
                <figcaption className="mt-1.5 text-xs italic text-[#4A3A2A]">
                  Credit: {activeStory.image_credit || 'Publisher'} {activeStory.image_license ? `(${activeStory.image_license})` : ''}
                </figcaption>
              )}
            </figure>
          )}

          {/* 4. Unified News Summary (Brief / Standard / Detailed + Structured 4-Part Breakdown) */}
          <section className={effectiveMode === 'bilingual' && hasBn ? 'grid grid-cols-1 gap-6 md:grid-cols-2 md:divide-x md:divide-[#E5DEC9]' : ''}>
            {(effectiveMode !== 'bn' || !hasBn) && (
              <div className="space-y-4">
                <p className="text-[16px] leading-relaxed text-[#1D120A]">{activeEn}</p>
                {activeStory.summary_en.what_happened && (
                  <div className="border-t border-[#EFE9DA] pt-3">
                    <h3 className="text-xs font-bold tracking-wider text-[#7A1C24] uppercase">What Happened</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_en.what_happened}</p>
                  </div>
                )}
                {activeStory.summary_en.important_details && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wider text-[#7A1C24] uppercase">Important Details</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_en.important_details}</p>
                  </div>
                )}
                {isApproved && activeStory.summary_en.different_perspectives && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wider text-[#7A1C24] uppercase">Different Perspectives</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_en.different_perspectives}</p>
                  </div>
                )}
                {isApproved && activeStory.summary_en.what_happens_next && (
                  <div>
                    <h3 className="text-xs font-bold tracking-wider text-[#7A1C24] uppercase">What Happens Next</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_en.what_happens_next}</p>
                  </div>
                )}
              </div>
            )}

            {hasBn && effectiveMode !== 'en' && (
              <div lang="bn" className={`font-bengali space-y-4 ${effectiveMode === 'bilingual' ? 'md:pl-6' : ''}`}>
                <p className="text-[16px] leading-relaxed text-[#1D120A]">{activeBn}</p>
                {activeStory.summary_bn?.what_happened && (
                  <div className="border-t border-[#EFE9DA] pt-3">
                    <h3 className="text-xs font-bold text-[#7A1C24]">মূল ঘটনা</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_bn.what_happened}</p>
                  </div>
                )}
                {activeStory.summary_bn?.important_details && (
                  <div>
                    <h3 className="text-xs font-bold text-[#7A1C24]">গুরুত্বপূর্ণ তথ্য</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_bn.important_details}</p>
                  </div>
                )}
                {activeStory.summary_bn?.different_perspectives && (
                  <div>
                    <h3 className="text-xs font-bold text-[#7A1C24]">বিভিন্ন মত ও অবস্থান</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_bn.different_perspectives}</p>
                  </div>
                )}
                {activeStory.summary_bn?.what_happens_next && (
                  <div>
                    <h3 className="text-xs font-bold text-[#7A1C24]">পরবর্তী পদক্ষেপ</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#2B1E12]">{activeStory.summary_bn.what_happens_next}</p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. References (Collapsed by default; newspaper name + direct link ONLY; zero language labels) */}
          <details className="border border-[#C8BFA8] bg-[#F4F1EA] p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-[#3C0612]">
              <span>References ({activeStory.references.length} original publisher links)</span>
              <ChevronDown className="h-4 w-4 text-[#7A1C24]" />
            </summary>
            <ul className="mt-3 space-y-2 border-t border-[#C8BFA8] pt-3 text-sm">
              {activeStory.references.map((ref, i) => (
                <li key={`${ref.article_url}-${i}`} className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-[#1D120A]">{ref.source_name}</strong>
                    {ref.hindi_original_headline && (
                      <span className="ml-2 text-[#2B1E12]">— {ref.hindi_original_headline}</span>
                    )}
                  </div>
                  <a
                    href={ref.article_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#0B2545] underline hover:text-[#7A1C24]"
                  >
                    <span>Open Publisher Report</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </li>
              ))}
            </ul>
          </details>

          {/* 6, 7, 8. Save / Share via WhatsApp / Report an Issue */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#C8BFA8] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {isApproved ? (
                <>
                  <button
                    type="button"
                    onClick={() => onToggleSave(activeStory)}
                    className={`inline-flex items-center gap-1.5 border px-4 py-2 text-sm font-bold ${
                      isSaved
                        ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]'
                        : 'border-[#3C0612] bg-[#3C0612] text-[#F8E7B4] hover:bg-[#560A1B]'
                    }`}
                  >
                    {isSaved ? <BookmarkCheck className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                    <span>{isSaved ? 'Saved on This Device' : 'Save Story'}</span>
                  </button>

                  <a
                    href={buildWhatsAppShareUrl(activeStory, effectiveMode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#C8BFA8] bg-[#EFE9DA] px-4 py-2 text-sm font-bold text-[#1D120A] hover:bg-[#E5DEC9]"
                  >
                    <Share2 className="h-4 w-4 text-[#7A1C24]" />
                    <span>Share via WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setShowIssueForm((v) => !v)}
                    className="inline-flex items-center gap-1.5 border border-[#C8BFA8] bg-white px-4 py-2 text-sm font-bold text-[#4A3A2A] hover:bg-[#EFE9DA]"
                  >
                    <Flag className="h-4 w-4 text-[#7A1C24]" />
                    <span>Report an Issue</span>
                  </button>
                </>
              ) : (
                <p className="text-xs italic text-[#5C4B3B]">
                  Bengali reports, Detailed summaries, Saved News, WhatsApp sharing, and Issue Reporting unlock once your account is approved by an administrator.
                </p>
              )}
            </div>
          </div>

          {/* 8b. Issue Report Form */}
          {showIssueForm && isApproved && (
            <form onSubmit={handleSubmitIssue} className="space-y-3 border border-[#7A1C24]/40 bg-[#F4F1EA] p-4">
              <h3 className="font-editorial text-lg font-bold text-[#3C0612]">Report an Editorial Issue</h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#4A3A2A] uppercase">Issue Type</label>
                  <select
                    value={issueType}
                    onChange={(e) => setIssueType(e.target.value as IssueType)}
                    className="mt-1 w-full border border-[#C8BFA8] bg-white px-3 py-2 text-sm"
                  >
                    {ISSUE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4A3A2A] uppercase">Description</label>
                <textarea
                  required
                  minLength={8}
                  rows={3}
                  value={issueDesc}
                  onChange={(e) => setIssueDesc(e.target.value)}
                  placeholder="Describe the factual error, spelling issue, or broken link..."
                  className="mt-1 w-full border border-[#C8BFA8] bg-white p-2.5 text-sm"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={submittingIssue}
                  className="border border-[#3C0612] bg-[#3C0612] px-4 py-1.5 text-sm font-bold text-[#F8E7B4] hover:bg-[#560A1B] disabled:opacity-60"
                >
                  {submittingIssue ? 'Submitting...' : 'Submit Report'}
                </button>
                {issueFeedback && <span className="text-xs font-semibold text-[#0B2545]">{issueFeedback}</span>}
              </div>
            </form>
          )}

          {/* 9. Related News Links */}
          {related.length > 0 && (
            <section className="border-t border-[#C8BFA8] pt-4">
              <h3 className="text-xs font-bold tracking-[0.12em] text-[#7A1C24] uppercase">Related News</h3>
              <ul className="mt-2.5 divide-y divide-[#EFE9DA]">
                {related.map((item) => (
                  <li key={item.id} className="py-2">
                    <button
                      type="button"
                      onClick={() => onSelectRelated(item)}
                      className="text-left font-bold text-[#1D120A] hover:text-[#7A1C24] hover:underline"
                    >
                      {effectiveMode === 'bn' && item.headline_bn ? item.headline_bn : item.headline_en}
                    </button>
                    <span className="ml-2 text-xs italic text-[#5C4B3B]">
                      ({item.primary_genre} • {formatIstTimestamp(item.published_at)})
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
