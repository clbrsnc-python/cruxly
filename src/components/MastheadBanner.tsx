import React from 'react';
import { Bookmark, LogOut, Newspaper, Shield, SlidersHorizontal } from 'lucide-react';
import { formatIstDateline } from '../lib/api';
import type { CruxlyUser } from '../types/cruxly';

export type ActivePortalSection = 'feed' | 'saved' | 'preferences' | 'admin';

interface MastheadBannerProps {
  user: CruxlyUser;
  activeSection: ActivePortalSection;
  savedCount: number;
  isApproved: boolean;
  hasAdminAccess: boolean;
  onSelectSection: (section: ActivePortalSection) => void;
  onLogout: () => void;
}

export const MastheadBanner: React.FC<MastheadBannerProps> = ({
  user,
  activeSection,
  savedCount,
  isApproved,
  hasAdminAccess,
  onSelectSection,
  onLogout,
}) => {
  return (
    <header className="mx-auto max-w-[1380px] px-4 pt-5 md:px-8">
      {/* Exact Screenshot 2 Burgundy-to-Navy Gold-Framed Masthead */}
      <div className="flex flex-col gap-4 rounded-md border-2 border-[#D4AF37] bg-gradient-to-r from-[#3C0612] via-[#260D28] to-[#0B2545] p-4 text-[#FBF9F4] shadow-lg md:flex-row md:items-center md:justify-between md:px-6 md:py-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onSelectSection('feed')}
            className="h-24 w-24 shrink-0 overflow-hidden rounded border border-[#D4AF37] bg-[#0B2545] text-left"
            aria-label="Cruxly home"
          >
            <img
              src="/assets/aistudio/cruxly_logo_c586d508.jpg"
              alt="Cruxly — Read deeper. Faster."
              className="h-full w-full object-cover"
            />
          </button>
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-[#F8E7B4] uppercase">
              {formatIstDateline()} • IST EDITION
            </p>
            <h1 className="font-editorial mt-1 text-2xl font-bold text-[#E5C158] md:text-[30px]">
              Welcome to Cruxly — Intelligent News for Intelligent Readers.
            </h1>
            <p className="mt-1 text-sm text-[#F4F1EA]">
              Signed in as: <strong className="text-[#FBF9F4]">{user.email}</strong>
              <span className="ml-2 text-xs text-[#F8E7B4]">
                ({user.is_super_admin ? 'Super Admin' : isApproved ? 'Approved Full Access' : 'Basic English Access — Approval Pending'})
              </span>
            </p>
          </div>
        </div>

        {/* High-contrast Logout button directly accessible */}
        <div className="flex flex-wrap items-center gap-2 self-end md:self-center">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded border border-[#D4AF37] bg-[#3C0612] px-4 py-2 text-sm font-bold text-[#FBF9F4] hover:bg-[#5A0B1C]"
          >
            <LogOut className="h-4 w-4 text-[#E5C158]" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Static Navigation Strip (Zero Animations per DPR) */}
      <nav
        aria-label="Primary portal navigation"
        className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#C8BFA8] pb-2"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectSection('feed')}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-1.5 text-sm font-bold ${
              activeSection === 'feed'
                ? 'border-[#3C0612] bg-[#3C0612] text-[#F8E7B4]'
                : 'border-[#C8BFA8] bg-[#FBF9F4] text-[#2B1E12] hover:bg-[#EFE9DA]'
            }`}
          >
            <Newspaper className="h-4 w-4" />
            <span>Newsroom Feed</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('saved')}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-1.5 text-sm font-bold ${
              activeSection === 'saved'
                ? 'border-[#3C0612] bg-[#3C0612] text-[#F8E7B4]'
                : 'border-[#C8BFA8] bg-[#FBF9F4] text-[#2B1E12] hover:bg-[#EFE9DA]'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>Saved News ({isApproved ? savedCount : 'Locked'})</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('preferences')}
            className={`inline-flex items-center gap-1.5 border px-3.5 py-1.5 text-sm font-bold ${
              activeSection === 'preferences'
                ? 'border-[#3C0612] bg-[#3C0612] text-[#F8E7B4]'
                : 'border-[#C8BFA8] bg-[#FBF9F4] text-[#2B1E12] hover:bg-[#EFE9DA]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Preferences {!isApproved ? '(Approval Required)' : ''}</span>
          </button>

          {hasAdminAccess && (
            <button
              type="button"
              onClick={() => onSelectSection('admin')}
              className={`inline-flex items-center gap-1.5 border px-3.5 py-1.5 text-sm font-bold ${
                activeSection === 'admin'
                  ? 'border-[#0B2545] bg-[#0B2545] text-[#E5C158]'
                  : 'border-[#0B2545]/40 bg-[#FBF9F4] text-[#0B2545] hover:bg-[#EFE9DA]'
              }`}
            >
              <Shield className="h-4 w-4" />
              <span>Admin Console</span>
            </button>
          )}
        </div>

        <span className="text-xs italic text-[#5C4B3B]">
          Read deeper. Faster.
        </span>
      </nav>
    </header>
  );
};
