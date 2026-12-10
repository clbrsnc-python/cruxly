import React, { useState } from 'react';
import { Save } from 'lucide-react';
import type {
  GenreRecord,
  PriorityLevel,
  ReadingMode,
  SummaryLength,
  UserPreferences,
} from '../types/cruxly';

const INDIAN_STATES = [
  'West Bengal',
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Kerala',
  'Gujarat',
  'Uttar Pradesh',
  'Bihar',
  'Jharkhand',
  'Odisha',
  'Assam',
  'Punjab',
  'Rajasthan',
  'Telangana',
  'Andhra Pradesh',
  'Madhya Pradesh',
];

interface PreferencesViewProps {
  preferences: UserPreferences;
  genres: GenreRecord[];
  sourceNames: string[];
  isApproved: boolean;
  onSave: (patch: Partial<UserPreferences>) => Promise<void>;
}

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  preferences,
  genres,
  sourceNames,
  isApproved,
  onSave,
}) => {
  const [preferredState, setPreferredState] = useState(preferences.preferred_state || 'West Bengal');
  const [preferredLang, setPreferredLang] = useState<ReadingMode>(preferences.preferred_language || 'bilingual');
  const [defaultLength, setDefaultLength] = useState<SummaryLength>(preferences.default_summary_length || 'standard');
  const [priorities, setPriorities] = useState<Record<string, PriorityLevel>>(preferences.genre_priorities || {});
  const [lengthOverrides, setLengthOverrides] = useState<Record<string, SummaryLength>>(
    preferences.category_length_overrides || {},
  );
  const [excludedSources, setExcludedSources] = useState<string[]>(preferences.excluded_sources || []);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!isApproved) {
    return (
      <section className="mt-4 border border-[#C8BFA8] bg-[#FBF9F4] p-6 text-[#1D120A]">
        <h2 className="font-editorial text-2xl font-bold text-[#3C0612]">Personalisation — Approval Required</h2>
        <p className="mt-2 text-[15px] text-[#2B1E12]">
          Once an administrator approves your Google account, you can configure your preferred Indian state, Bengali/Bilingual defaults, High/Medium/Low genre priorities, per-genre summary length overrides, and newspaper filters here.
        </p>
      </section>
    );
  }

  function toggleExcludedSource(name: string) {
    setExcludedSources((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await onSave({
        preferred_state: preferredState,
        preferred_language: preferredLang,
        default_summary_length: defaultLength,
        genre_priorities: priorities,
        category_length_overrides: lengthOverrides,
        excluded_sources: excludedSources,
      });
      setMessage('Editorial preferences saved and applied to your feed.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-6 border border-[#C8BFA8] bg-[#FBF9F4] p-6 text-[#1D120A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8BFA8] pb-3">
        <div>
          <h2 className="font-editorial text-2xl font-bold text-[#3C0612]">Reader Personalisation</h2>
          <p className="mt-0.5 text-xs text-[#5C4B3B]">
            Tailor your regional edition, default summary depth, genre priority ranking, and publisher roster.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 border border-[#3C0612] bg-[#3C0612] px-4 py-2 text-sm font-bold text-[#F8E7B4] hover:bg-[#560A1B] disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
        </button>
      </div>

      {message && (
        <div className="border border-[#0B2545]/40 bg-[#EFE9DA] px-4 py-2 text-sm font-semibold text-[#0B2545]">
          {message}
        </div>
      )}

      {/* Core Defaults */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-bold tracking-wider text-[#5C4B3B] uppercase">Preferred Indian State</label>
          <select
            value={preferredState}
            onChange={(e) => setPreferredState(e.target.value)}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-3 py-2 text-sm"
          >
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold tracking-wider text-[#5C4B3B] uppercase">Default Reading Language</label>
          <select
            value={preferredLang}
            onChange={(e) => setPreferredLang(e.target.value as ReadingMode)}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-3 py-2 text-sm"
          >
            <option value="bilingual">Bilingual (Side-by-Side EN &amp; বাংলা)</option>
            <option value="en">English Only</option>
            <option value="bn">Bengali Only (বাংলা)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold tracking-wider text-[#5C4B3B] uppercase">Default Summary Length</label>
          <select
            value={defaultLength}
            onChange={(e) => setDefaultLength(e.target.value as SummaryLength)}
            className="mt-1 w-full border border-[#C8BFA8] bg-white px-3 py-2 text-sm"
          >
            <option value="brief">Brief (2–3 sentences)</option>
            <option value="standard">Standard (Balanced report)</option>
            <option value="detailed">Detailed (Full multi-angle analysis)</option>
          </select>
        </div>
      </div>

      {/* Genre Priority & Per-Genre Summary Length Override Table */}
      <div>
        <h3 className="font-editorial text-lg font-bold text-[#3C0612]">Genre Priorities &amp; Summary Depth Overrides</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] text-xs text-[#3C0612] uppercase">
                <th className="px-3 py-2">Genre</th>
                <th className="px-3 py-2">Bengali Title</th>
                <th className="px-3 py-2">Priority</th>
                <th className="px-3 py-2">Summary Length Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {genres.map((g) => (
                <tr key={g.id}>
                  <td className="px-3 py-2 font-bold">{g.name_en}</td>
                  <td lang="bn" className="font-bengali px-3 py-2 text-[#4A3A2A]">
                    {g.name_bn}
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={priorities[g.name_en] || 'Medium'}
                      onChange={(e) =>
                        setPriorities((prev) => ({ ...prev, [g.name_en]: e.target.value as PriorityLevel }))
                      }
                      className="border border-[#C8BFA8] bg-white px-2.5 py-1 text-xs"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </td>
                  <td className="px-3 py-2">
                    <select
                      value={lengthOverrides[g.name_en] || ''}
                      onChange={(e) => {
                        const val = e.target.value as SummaryLength | '';
                        setLengthOverrides((prev) => {
                          const next = { ...prev };
                          if (!val) delete next[g.name_en];
                          else next[g.name_en] = val;
                          return next;
                        });
                      }}
                      className="border border-[#C8BFA8] bg-white px-2.5 py-1 text-xs"
                    >
                      <option value="">Use Default ({defaultLength})</option>
                      <option value="brief">Brief</option>
                      <option value="standard">Standard</option>
                      <option value="detailed">Detailed</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Included / Excluded Newspapers */}
      <div>
        <h3 className="font-editorial text-lg font-bold text-[#3C0612]">Newspaper Roster Filter</h3>
        <p className="mt-0.5 text-xs text-[#5C4B3B]">
          Uncheck any newspaper you prefer to exclude from your personalised feed.
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {sourceNames.map((name) => {
            const included = !excludedSources.includes(name);
            return (
              <label
                key={name}
                className="flex cursor-pointer items-center gap-2 border border-[#C8BFA8] bg-[#F4F1EA] px-3 py-2 text-xs font-semibold"
              >
                <input
                  type="checkbox"
                  checked={included}
                  onChange={() => toggleExcludedSource(name)}
                  className="accent-[#3C0612]"
                />
                <span>{name}</span>
              </label>
            );
          })}
        </div>
      </div>
    </form>
  );
};
