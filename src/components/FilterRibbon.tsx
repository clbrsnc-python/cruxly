import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { EditionSlot, GenreRecord, Geography, ReadingMode, SummaryLength } from '../types/cruxly';

export interface FeedFilterState {
  edition: EditionSlot | 'all';
  readingMode: ReadingMode;
  summaryLength: SummaryLength;
  geography: Geography | 'all';
  genre: string;
  source: string;
  keyword: string;
  dateFrom: string;
  dateTo: string;
}

interface FilterRibbonProps {
  filters: FeedFilterState;
  genres: GenreRecord[];
  sourceNames: string[];
  isApproved: boolean;
  totalCount: number;
  shownCount: number;
  savedCount: number;
  onChange: (patch: Partial<FeedFilterState>) => void;
  onReset: () => void;
  onOpenSavedTab: () => void;
}

export const FilterRibbon: React.FC<FilterRibbonProps> = ({
  filters,
  genres,
  sourceNames,
  isApproved,
  totalCount,
  shownCount,
  savedCount,
  onChange,
  onReset,
  onOpenSavedTab,
}) => {
  const minDateIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const maxDateIso = new Date().toISOString().slice(0, 10);

  const hasActiveFilters =
    filters.geography !== 'all' ||
    filters.genre !== 'all' ||
    filters.source !== 'all' ||
    filters.keyword.trim() !== '' ||
    filters.dateFrom !== '' ||
    filters.dateTo !== '';

  return (
    <section
      aria-label="Editorial desk filters"
      className="mt-4 border border-[#C8BFA8] bg-[#FBF9F4] p-4 shadow-sm"
    >
      {/* Row 1: Edition Tabs + Reading Mode / Length Toggles (Clean Static Redesign) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE9DA] pb-3">
        <div className="flex flex-wrap items-center gap-4 text-[15px]">
          {(
            [
              { key: 'all', label: 'All / Live Feed' },
              { key: 'morning', label: 'Morning Edition (06:00 AM)' },
              { key: 'evening', label: 'Evening Edition (06:00 PM)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChange({ edition: tab.key })}
              className={`border-b-2 pb-1 font-bold ${
                filters.edition === tab.key
                  ? 'border-[#7A1C24] text-[#7A1C24]'
                  : 'border-transparent text-[#4A3A2A] hover:text-[#1D120A]'
              }`}
            >
              {tab.label}
            </button>
          ))}

          {isApproved && (
            <button
              type="button"
              onClick={onOpenSavedTab}
              className="border-b-2 border-transparent pb-1 font-bold text-[#4A3A2A] hover:text-[#7A1C24]"
            >
              Saved News ({savedCount})
            </button>
          )}
        </div>

        {/* Reading Language + Summary Depth Segmented Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex border border-[#C8BFA8] bg-[#F4F1EA]" role="group" aria-label="Reading language">
            {(
              [
                { key: 'bilingual', label: 'Bilingual', locked: !isApproved },
                { key: 'en', label: 'English', locked: false },
                { key: 'bn', label: 'বাংলা', locked: !isApproved },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={opt.locked}
                title={opt.locked ? 'Unlocked after admin approval' : opt.label}
                onClick={() => onChange({ readingMode: opt.key })}
                className={`px-3 py-1.5 font-bold ${
                  filters.readingMode === opt.key
                    ? 'bg-[#3C0612] text-[#F8E7B4]'
                    : opt.locked
                      ? 'cursor-not-allowed text-[#8B7D6B]'
                      : 'text-[#2B1E12] hover:bg-[#EFE9DA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex border border-[#C8BFA8] bg-[#F4F1EA]" role="group" aria-label="Summary depth">
            {(
              [
                { key: 'brief', label: 'Brief', locked: false },
                { key: 'standard', label: 'Standard', locked: false },
                { key: 'detailed', label: 'Detailed', locked: !isApproved },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={opt.locked}
                title={opt.locked ? 'Unlocked after admin approval' : opt.label}
                onClick={() => onChange({ summaryLength: opt.key })}
                className={`px-3 py-1.5 font-bold ${
                  filters.summaryLength === opt.key
                    ? 'bg-[#0B2545] text-[#F8E7B4]'
                    : opt.locked
                      ? 'cursor-not-allowed text-[#8B7D6B]'
                      : 'text-[#2B1E12] hover:bg-[#EFE9DA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Compact Single-Row Editorial Filter Bar */}
      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold tracking-wider text-[#5C4B3B] uppercase">
            Geography
          </label>
          <select
            value={filters.geography}
            onChange={(e) => onChange({ geography: e.target.value as Geography | 'all' })}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-sm text-[#1D120A]"
          >
            <option value="all">All Geographies</option>
            <option value="State">State (West Bengal)</option>
            <option value="National">National</option>
            <option value="International">International</option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold tracking-wider text-[#5C4B3B] uppercase">
            Genre
          </label>
          <select
            value={filters.genre}
            onChange={(e) => onChange({ genre: e.target.value })}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-sm text-[#1D120A]"
          >
            <option value="all">All 12 Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={g.name_en}>
                {g.name_en}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold tracking-wider text-[#5C4B3B] uppercase">
            Newspaper
          </label>
          <select
            value={filters.source}
            onChange={(e) => onChange({ source: e.target.value })}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-sm text-[#1D120A]"
          >
            <option value="all">All Newspapers</option>
            {sourceNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label className="block text-[11px] font-bold tracking-wider text-[#5C4B3B] uppercase">
            Search Headlines &amp; Topics
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute top-2 left-2.5 h-4 w-4 text-[#6B5A49]" />
            <input
              type="text"
              value={filters.keyword}
              onChange={(e) => onChange({ keyword: e.target.value })}
              placeholder="Keyword in English or বাংলা..."
              className="w-full border border-[#C8BFA8] bg-white py-1.5 pr-3 pl-8 text-sm text-[#1D120A] placeholder:text-[#7D6C5B]"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label className="block text-[11px] font-bold tracking-wider text-[#5C4B3B] uppercase">
            90-Day Archive Date {!isApproved && '(Approved Only)'}
          </label>
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="date"
              disabled={!isApproved}
              min={minDateIso}
              max={maxDateIso}
              value={filters.dateFrom}
              onChange={(e) => onChange({ dateFrom: e.target.value })}
              aria-label="Archive start date"
              className="w-1/2 border border-[#C8BFA8] bg-white px-2 py-1.5 text-xs text-[#1D120A] disabled:cursor-not-allowed disabled:bg-[#EFE9DA] disabled:text-[#7D6C5B]"
            />
            <span className="text-xs text-[#5C4B3B]">–</span>
            <input
              type="date"
              disabled={!isApproved}
              min={minDateIso}
              max={maxDateIso}
              value={filters.dateTo}
              onChange={(e) => onChange({ dateTo: e.target.value })}
              aria-label="Archive end date"
              className="w-1/2 border border-[#C8BFA8] bg-white px-2 py-1.5 text-xs text-[#1D120A] disabled:cursor-not-allowed disabled:bg-[#EFE9DA] disabled:text-[#7D6C5B]"
            />
          </div>
        </div>
      </div>

      {/* Footer count & Reset */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFE9DA] pt-2.5 text-xs text-[#5C4B3B]">
        <span>
          Showing <strong>{shownCount}</strong> of <strong>{totalCount}</strong> consolidated briefings
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 font-bold text-[#7A1C24] underline hover:text-[#3C0612]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Clear Filters</span>
          </button>
        )}
      </div>
    </section>
  );
};
