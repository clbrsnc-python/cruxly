import React, { useRef, useState } from 'react';
import { Download, ExternalLink, Trash2, Upload } from 'lucide-react';
import { formatIstTimestamp } from '../lib/api';
import { exportSavedStoriesJson, isSavedStoryExpired } from '../lib/savedNews';
import type { SavedLocalStory } from '../types/cruxly';

interface SavedNewsTableProps {
  userEmail: string;
  isApproved: boolean;
  items: SavedLocalStory[];
  onOpenStoryId: (storyId: string) => void;
  onRemove: (storyId: string) => void;
  onImportJson: (jsonText: string) => void;
}

export const SavedNewsTable: React.FC<SavedNewsTableProps> = ({
  userEmail,
  isApproved,
  items,
  onOpenStoryId,
  onRemove,
  onImportJson,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  if (!isApproved) {
    return (
      <section className="mt-4 border border-[#C8BFA8] bg-[#FBF9F4] p-6 text-[#1D120A]">
        <h2 className="font-editorial text-2xl font-bold text-[#3C0612]">Saved News — Approval Required</h2>
        <p className="mt-2 text-[15px] text-[#2B1E12]">
          Your Google account currently has Basic English Portal access. Once an administrator approves your membership, you can bookmark briefings directly to your browser’s local storage with JSON export and import.
        </p>
      </section>
    );
  }

  function handleExport() {
    const content = exportSavedStoriesJson(userEmail);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cruxly-saved-news-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result || ''));
        setImportStatus('Saved headlines imported into your browser storage.');
      } catch {
        setImportStatus('Invalid JSON file. Please select a valid Cruxly Saved News backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <section className="mt-4 border border-[#C8BFA8] bg-[#FBF9F4] p-5 text-[#1D120A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8BFA8] pb-3">
        <div>
          <h2 className="font-editorial text-2xl font-bold text-[#3C0612]">Saved News (Browser Local Storage)</h2>
          <p className="mt-0.5 text-xs text-[#5C4B3B]">
            Stored privately on this device for <strong>{userEmail}</strong> • Headlines-only register ordered newest first • Full summaries expire after 90 days; original publisher links remain accessible.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={items.length === 0}
            className="inline-flex items-center gap-1.5 border border-[#C8BFA8] bg-[#F4F1EA] px-3 py-1.5 text-xs font-bold text-[#1D120A] hover:bg-[#EFE9DA] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 border border-[#C8BFA8] bg-[#F4F1EA] px-3 py-1.5 text-xs font-bold text-[#1D120A] hover:bg-[#EFE9DA]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {importStatus && <p className="mt-3 text-xs font-bold text-[#0B2545]">{importStatus}</p>}

      {items.length === 0 ? (
        <p className="py-10 text-center text-sm italic text-[#5C4B3B]">
          No saved stories yet. Click “Save” on any briefing in the Newsroom Feed to add it to this device.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] text-xs tracking-wider text-[#3C0612] uppercase">
                <th className="px-3 py-2.5">Headline</th>
                <th className="px-3 py-2.5">Genre &amp; Geography</th>
                <th className="px-3 py-2.5">Saved (IST)</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {items.map((item) => {
                const expired = isSavedStoryExpired(item);
                return (
                  <tr key={item.story_id} className="hover:bg-[#F4F1EA]">
                    <td className="px-3 py-3 align-top">
                      {expired ? (
                        <div>
                          <p className="font-bold text-[#4A3A2A]">{item.headline_en}</p>
                          {item.headline_bn && (
                            <p lang="bn" className="font-bengali mt-0.5 text-sm text-[#4A3A2A]">
                              {item.headline_bn}
                            </p>
                          )}
                          <p className="mt-1 text-xs italic text-[#7A1C24]">
                            Summary archived beyond 90-day live window. Original publisher links:
                          </p>
                          <div className="mt-1 flex flex-wrap gap-2 text-xs">
                            {item.references.map((r, idx) => (
                              <a
                                key={`${r.article_url}-${idx}`}
                                href={r.article_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#0B2545] underline"
                              >
                                <span>{r.source_name}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenStoryId(item.story_id)}
                          className="text-left"
                        >
                          <p className="font-bold text-[#1D120A] hover:text-[#7A1C24] hover:underline">
                            {item.headline_en}
                          </p>
                          {item.headline_bn && (
                            <p lang="bn" className="font-bengali mt-0.5 text-sm text-[#2B1E12]">
                              {item.headline_bn}
                            </p>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-3 align-top text-xs text-[#4A3A2A]">
                      <div className="font-bold text-[#7A1C24]">{item.primary_genre}</div>
                      <div>
                        {item.geography}
                        {item.state_name ? ` (${item.state_name})` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top text-xs whitespace-nowrap text-[#5C4B3B]">
                      {formatIstTimestamp(item.saved_at)}
                    </td>
                    <td className="px-3 py-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => onRemove(item.story_id)}
                        className="inline-flex items-center gap-1 border border-[#7A1C24]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#7A1C24] hover:bg-[#3C0612] hover:text-[#F8E7B4]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
