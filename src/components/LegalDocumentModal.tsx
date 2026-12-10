import React from 'react';
import { X } from 'lucide-react';

export type LegalDocKey = 'charter' | 'privacy' | 'copyright' | 'guidelines';

const LEGAL_DOCS: Record<LegalDocKey, { title: string; subtitle: string; sections: Array<{ heading: string; body: string }> }> = {
  charter: {
    title: 'Editorial Charter',
    subtitle: 'Cruxly — Independent Bilingual News Intelligence Standard',
    sections: [
      {
        heading: '1. Unified Multi-Source Synthesis',
        body: 'Cruxly consolidates reporting from verified Indian and international dailies into a single factual report per event. We never publish newspaper-by-newspaper summaries or opinion columns.',
      },
      {
        heading: '2. Paschimbanga Bangla Akademi Linguistic Standard',
        body: 'All Bengali briefings adhere strictly to West Bengal Kolkata broadsheet prose (মান্য চলিত রীতি) and Paschimbanga Bangla Akademi orthography. Hindi dailies (Prabhat Khabar and Punjab Kesari) are displayed exclusively as original Hindi headlines with direct publisher links.',
      },
      {
        heading: '3. Sensitive News Verification Gate',
        body: 'Sensitive, communal, or unverified developing events are withheld automatically unless confirmed independently by at least five distinct approved newspapers reporting consistent central facts. Conflicting casualty or numeric figures are omitted rather than estimated.',
      },
      {
        heading: '4. Permanent Content Exclusions',
        body: 'Horoscopes, astrology, tarot, panchang, Opinion & Editorial columns, and unverified gossip are permanently excluded from ingestion.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'Minimal Data Collection & Browser-Local Bookmarks',
    sections: [
      {
        heading: '1. Account Identity',
        body: 'Cruxly uses Google Sign-In solely to authenticate your email address and display name. We never access your Gmail, Drive files, contacts, or calendar.',
      },
      {
        heading: '2. Saved News Stored on Your Device',
        body: 'Stories you save are stored locally inside your browser (localStorage) scoped to your email address. Cruxly servers do not track your private reading list, and you can export or import your saved headlines as JSON at any time.',
      },
      {
        heading: '3. 90-Day Rolling Archive & Immutable Admin Audit',
        body: 'Live news summaries are automatically pruned after 90 days. Administrative governance actions are logged immutably for 12 months to maintain editorial accountability.',
      },
    ],
  },
  copyright: {
    title: 'Copyright & Terms of Service',
    subtitle: 'Respecting Original Publishers & Fair-Dealing Attribution',
    sections: [
      {
        heading: '1. Transformative Original Headlines & Summaries',
        body: 'Cruxly generates original, non-verbatim English and Bengali summaries strictly for personal news briefing. No full publisher article is ever copied, cached, or republished.',
      },
      {
        heading: '2. Direct Publisher Attribution',
        body: 'Every consolidated briefing includes collapsed direct attribution links pointing straight to each original publisher’s live URL. All publisher trademarks and original journalism remain the sole property of their respective media houses.',
      },
      {
        heading: '3. 90-Day Summary Retention Limit',
        body: 'To respect publisher copyright boundaries, Cruxly retains consolidated summaries for a rolling 90-day live window. After 90 days, Saved News entries retain only your headline bookmark and direct original publisher links.',
      },
    ],
  },
  guidelines: {
    title: 'Reader Guidelines',
    subtitle: 'Access Tiers, Editions & Issue Reporting',
    sections: [
      {
        heading: '1. Basic vs Approved Reader Access',
        body: 'Signing in with Google immediately unlocks the Basic English Portal (Live, Morning, and Evening English headlines, Brief & Standard summaries, search, and direct publisher links). Once approved by an administrator, your account unlocks Bengali and Side-by-Side Bilingual editions, Detailed summaries, the 90-day searchable archive, Saved News, and full personalisation.',
      },
      {
        heading: '2. Daily Edition Cadence (IST)',
        body: 'Scheduled Morning (06:00 AM IST) and Evening (06:00 PM IST) editions are compiled alongside ongoing live updates.',
      },
      {
        heading: '3. Reporting Inaccuracies',
        body: 'Approved readers can flag factual errors, misleading summaries, or broken source links directly from any Story Detail view using the Report an Issue form.',
      },
    ],
  },
};

interface LegalDocumentModalProps {
  docKey: LegalDocKey | null;
  onClose: () => void;
}

export const LegalDocumentModal: React.FC<LegalDocumentModalProps> = ({ docKey, onClose }) => {
  if (!docKey) return null;
  const doc = LEGAL_DOCS[docKey];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto border-2 border-[#D4AF37] bg-[#FBF9F4] text-[#1D120A] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#C8BFA8] bg-[#3C0612] px-6 py-4 text-[#FBF9F4]">
          <div>
            <p className="text-xs tracking-[0.16em] text-[#F8E7B4] uppercase">Cruxly Governance</p>
            <h2 className="font-editorial mt-1 text-2xl font-bold text-[#E5C158]">{doc.title}</h2>
            <p className="mt-0.5 text-sm text-[#F4F1EA]/90">{doc.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#D4AF37]/60 bg-[#24020A] p-1.5 text-[#F8E7B4] hover:bg-[#520A1A]"
            aria-label="Close document"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-6">
          {doc.sections.map((section) => (
            <section key={section.heading} className="border-b border-[#EFE9DA] pb-4 last:border-b-0">
              <h3 className="font-editorial text-lg font-bold text-[#3C0612]">{section.heading}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-[#2B1E12]">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[#C8BFA8] bg-[#EFE9DA] px-6 py-3 text-xs text-[#4A3A2A]">
          <span>Designed &amp; Crafted by: Dr Joydip Chandra | © 2026 Cruxly</span>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#3C0612] bg-[#3C0612] px-4 py-1.5 text-sm font-semibold text-[#FBF9F4] hover:bg-[#560A1B]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
