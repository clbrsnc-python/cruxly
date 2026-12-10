import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { api, formatIstTimestamp } from '../lib/api';
import type {
  AdminRole,
  AuditLogRecord,
  CruxlyUser,
  GenreRecord,
  HealthCheckRecord,
  IssueReportRecord,
  LegalStatus,
  SourceRecord,
  StoryRecord,
} from '../types/cruxly';

type AdminTab = 'overview' | 'users' | 'sources' | 'genres' | 'issues' | 'audit';

const ASSIGNABLE_ROLES: AdminRole[] = [
  'reader',
  'user_management_admin',
  'news_sources_admin',
  'categories_admin',
  'monitoring_admin',
  'reports_admin',
];

interface AdminConsoleProps {
  currentUser: CruxlyUser;
  onNewsIngested: () => void;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({ currentUser, onNewsIngested }) => {
  const isSuper = currentUser.is_super_admin || currentUser.roles.includes('super_admin');
  const canUsers = isSuper || currentUser.roles.includes('user_management_admin');
  const canSources = isSuper || currentUser.roles.includes('news_sources_admin') || currentUser.roles.includes('monitoring_admin');
  const canGenres = isSuper || currentUser.roles.includes('categories_admin');
  const canIssues = isSuper || currentUser.roles.includes('reports_admin');
  const canAudit = isSuper || currentUser.roles.includes('monitoring_admin');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [notice, setNotice] = useState<string | null>(null);
  const [busyIngest, setBusyIngest] = useState(false);

  const [overview, setOverview] = useState<{
    stats: Record<string, number>;
    health: HealthCheckRecord[];
    databaseMode: string;
  } | null>(null);
  const [users, setUsers] = useState<CruxlyUser[]>([]);
  const [sources, setSources] = useState<SourceRecord[]>([]);
  const [modStories, setModStories] = useState<StoryRecord[]>([]);
  const [genres, setGenres] = useState<GenreRecord[]>([]);
  const [issues, setIssues] = useState<IssueReportRecord[]>([]);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);

  const [newGenreEn, setNewGenreEn] = useState('');
  const [newGenreBn, setNewGenreBn] = useState('');
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceLang, setNewSourceLang] = useState<'en' | 'bn' | 'hi'>('en');
  const [newSourceRss, setNewSourceRss] = useState('');

  async function loadTabData(active: AdminTab) {
    try {
      if (active === 'overview') {
        setOverview(await api.adminOverview());
      } else if (active === 'users' && canUsers) {
        setUsers((await api.adminUsers()).users);
      } else if (active === 'sources' && canSources) {
        const [srcRes, modRes] = await Promise.all([api.adminSources(), api.adminModerationStories()]);
        setSources(srcRes.sources);
        setModStories(modRes.stories);
      } else if (active === 'genres' && canGenres) {
        setGenres((await api.adminGenres()).genres);
      } else if (active === 'issues' && canIssues) {
        setIssues((await api.adminIssues()).issues);
      } else if (active === 'audit' && canAudit) {
        setLogs((await api.adminAuditLogs()).logs);
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to load administrative records.');
    }
  }

  useEffect(() => {
    void loadTabData(tab);
  }, [tab]);

  async function handleRunLiveIngest() {
    setBusyIngest(true);
    setNotice(null);
    try {
      const res = await api.adminIngestLive(6);
      setNotice(
        res.message ||
          `Live official RSS + Groq/Gemini sync completed: ${res.ingested} published, ${res.flagged} flagged for 5-source review.${
            res.errors.length ? ` (${res.errors.length} feed warnings)` : ''
          }`,
      );
      onNewsIngested();
      await loadTabData(tab);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Live RSS ingestion failed.');
    } finally {
      setBusyIngest(false);
    }
  }

  async function handleUserStatus(email: string, account_status: 'approved' | 'pending' | 'rejected') {
    try {
      await api.adminUpdateUser(email, { account_status });
      setNotice(`Updated ${email} to ${account_status}.`);
      await loadTabData('users');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update user.');
    }
  }

  async function handleToggleRole(user: CruxlyUser, role: AdminRole) {
    const has = user.roles.includes(role);
    const nextRoles = has ? user.roles.filter((r) => r !== role) : [...user.roles, role];
    try {
      await api.adminUpdateUser(user.email, { roles: nextRoles.length ? nextRoles : ['reader'] });
      setNotice(`Updated administrative roles for ${user.email}.`);
      await loadTabData('users');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Role update failed.');
    }
  }

  async function handleUpdateSource(src: SourceRecord, legal_status: LegalStatus, is_active: boolean) {
    try {
      await api.adminUpdateSource(src.id, { legal_status, is_active });
      setNotice(`Updated clearance for ${src.name} (${legal_status}).`);
      await loadTabData('sources');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update source.');
    }
  }

  async function handleCreateSource(e: React.FormEvent) {
    e.preventDefault();
    if (!newSourceName.trim() || !newSourceRss.trim()) return;
    try {
      await api.adminCreateSource({
        name: newSourceName.trim(),
        language: newSourceLang,
        default_geography: newSourceLang === 'bn' ? 'State' : 'National',
        direct_rss_urls: [newSourceRss.trim()],
        discovery_rss_urls: [],
        direct_rss_status: 'pending',
        legal_status: 'pending_review',
        clearance_notes: 'Added via Admin Console; awaiting legal verification.',
        is_active: false,
      });
      setNewSourceName('');
      setNewSourceRss('');
      setNotice('New source registered in pending_review state.');
      await loadTabData('sources');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to add source.');
    }
  }

  async function handleCreateGenre(e: React.FormEvent) {
    e.preventDefault();
    if (!newGenreEn.trim() || !newGenreBn.trim()) return;
    try {
      await api.adminCreateGenre(newGenreEn, newGenreBn);
      setNewGenreEn('');
      setNewGenreBn('');
      setNotice('Added new bilingual genre.');
      await loadTabData('genres');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to create genre.');
    }
  }

  async function handleDeleteGenre(genre: GenreRecord) {
    const fallback = genres.find((g) => g.id !== genre.id);
    if (!fallback) return;
    try {
      await api.adminDeleteGenre(genre.id, fallback.name_en);
      setNotice(`Removed "${genre.name_en}" and reassigned existing stories to "${fallback.name_en}".`);
      await loadTabData('genres');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to delete genre.');
    }
  }

  async function handleModerateStory(storyId: string, status: StoryRecord['status']) {
    try {
      await api.adminModerateStory(
        storyId,
        status,
        status === 'published' ? null : 'Withheld by editorial review.',
      );
      setNotice(`Story moderation updated to ${status}.`);
      onNewsIngested();
      await loadTabData('sources');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Moderation failed.');
    }
  }

  async function handleIssueUpdate(issue: IssueReportRecord, status: IssueReportRecord['status']) {
    try {
      await api.adminUpdateIssue(issue.id, status, `Marked ${status} by ${currentUser.email}`);
      setNotice(`Issue report marked ${status}.`);
      await loadTabData('issues');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update issue.');
    }
  }

  return (
    <section className="mt-4 border border-[#0B2545]/40 bg-[#FBF9F4] p-5 text-[#1D120A]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C8BFA8] pb-3">
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-[#0B2545] uppercase">
            Cruxly Governance Desk • 6-Role RBAC
          </p>
          <h2 className="font-editorial text-2xl font-bold text-[#3C0612]">Administrative Console</h2>
        </div>

        {canSources && (
          <button
            type="button"
            disabled={busyIngest}
            onClick={handleRunLiveIngest}
            className="inline-flex items-center gap-2 border border-[#D4AF37] bg-[#0B2545] px-4 py-2 text-xs font-bold text-[#F8E7B4] hover:bg-[#133560] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${busyIngest ? 'animate-spin' : ''}`} />
            <span>{busyIngest ? 'Fetching Official RSS & Synthesising...' : 'Run Live RSS + Gemini Sync'}</span>
          </button>
        )}
      </div>

      {/* Static Sub-Navigation */}
      <div className="mt-3 flex flex-wrap gap-1.5 border-b border-[#EFE9DA] pb-3 text-xs font-bold">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`border px-3 py-1.5 ${tab === 'overview' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
        >
          Overview &amp; Health
        </button>
        {canUsers && (
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`border px-3 py-1.5 ${tab === 'users' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
          >
            User Approvals &amp; Roles
          </button>
        )}
        {canSources && (
          <button
            type="button"
            onClick={() => setTab('sources')}
            className={`border px-3 py-1.5 ${tab === 'sources' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
          >
            Sources &amp; Moderation
          </button>
        )}
        {canGenres && (
          <button
            type="button"
            onClick={() => setTab('genres')}
            className={`border px-3 py-1.5 ${tab === 'genres' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
          >
            12 Genres
          </button>
        )}
        {canIssues && (
          <button
            type="button"
            onClick={() => setTab('issues')}
            className={`border px-3 py-1.5 ${tab === 'issues' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
          >
            Issue Reports
          </button>
        )}
        {canAudit && (
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`border px-3 py-1.5 ${tab === 'audit' ? 'border-[#0B2545] bg-[#0B2545] text-[#F8E7B4]' : 'border-[#C8BFA8] bg-[#F4F1EA]'}`}
          >
            12-Month Audit Logs
          </button>
        )}
      </div>

      {notice && (
        <div className="mt-3 border border-[#7A1C24]/40 bg-[#EFE9DA] px-4 py-2 text-xs font-bold text-[#3C0612]">
          {notice}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="mt-4 space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="border border-[#C8BFA8] bg-[#F4F1EA] p-4">
              <p className="text-xs font-bold text-[#5C4B3B] uppercase">Published Briefings</p>
              <p className="font-editorial mt-1 text-3xl font-bold text-[#3C0612]">{overview.stats.publishedStories}</p>
            </div>
            <div className="border border-[#C8BFA8] bg-[#F4F1EA] p-4">
              <p className="text-xs font-bold text-[#5C4B3B] uppercase">Pending User Approvals</p>
              <p className="font-editorial mt-1 text-3xl font-bold text-[#7A1C24]">{overview.stats.pendingUsers}</p>
            </div>
            <div className="border border-[#C8BFA8] bg-[#F4F1EA] p-4">
              <p className="text-xs font-bold text-[#5C4B3B] uppercase">Active Cleared Sources</p>
              <p className="font-editorial mt-1 text-3xl font-bold text-[#0B2545]">
                {overview.stats.activeSources} / {overview.stats.totalSources}
              </p>
            </div>
            <div className="border border-[#C8BFA8] bg-[#F4F1EA] p-4">
              <p className="text-xs font-bold text-[#5C4B3B] uppercase">Open Issue Reports</p>
              <p className="font-editorial mt-1 text-3xl font-bold text-[#3C0612]">{overview.stats.openIssues}</p>
            </div>
          </div>

          <div className="border border-[#C8BFA8] bg-white p-4">
            <h3 className="font-editorial text-lg font-bold text-[#3C0612]">Platform Service Health</h3>
            <ul className="mt-2 divide-y divide-[#EFE9DA] text-sm">
              {overview.health.map((h) => (
                <li key={h.service_name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <strong className="text-[#1D120A]">{h.service_name}</strong>
                    <p className="text-xs text-[#5C4B3B]">{h.details}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-xs font-bold ${
                      h.status === 'Healthy'
                        ? 'bg-[#E5F2E8] text-[#17592B]'
                        : h.status === 'Warning'
                          ? 'bg-[#F8E7B4] text-[#5C3D00]'
                          : 'bg-[#F9DADA] text-[#7A1C24]'
                    }`}
                  >
                    {h.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 2: USERS & ROLES */}
      {tab === 'users' && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] uppercase">
                <th className="px-3 py-2">Reader</th>
                <th className="px-3 py-2">Access Tier</th>
                <th className="px-3 py-2">Administrative Roles</th>
                <th className="px-3 py-2 text-right">Approval Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {users.map((u) => (
                <tr key={u.email}>
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-[#1D120A]">{u.display_name}</div>
                    <div className="text-[#5C4B3B]">{u.email}</div>
                  </td>
                  <td className="px-3 py-2.5 font-bold uppercase text-[#0B2545]">{u.account_status}</td>
                  <td className="px-3 py-2.5">
                    {u.is_super_admin ? (
                      <span className="font-bold text-[#7A1C24]">super_admin (Protected)</span>
                    ) : isSuper ? (
                      <div className="flex flex-wrap gap-1.5">
                        {ASSIGNABLE_ROLES.map((role) => (
                          <label key={role} className="inline-flex items-center gap-1 border border-[#C8BFA8] bg-white px-2 py-0.5">
                            <input
                              type="checkbox"
                              checked={u.roles.includes(role)}
                              onChange={() => handleToggleRole(u, role)}
                              className="accent-[#3C0612]"
                            />
                            <span>{role}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <span>{u.roles.join(', ')}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {!u.is_super_admin && (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.email, 'approved')}
                          className="border border-[#17592B] bg-[#17592B] px-2.5 py-1 font-bold text-white"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.email, 'pending')}
                          className="border border-[#C8BFA8] bg-[#EFE9DA] px-2.5 py-1 font-bold text-[#2B1E12]"
                        >
                          Basic Only
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUserStatus(u.email, 'rejected')}
                          className="border border-[#7A1C24] bg-white px-2.5 py-1 font-bold text-[#7A1C24]"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: SOURCES & MODERATION */}
      {tab === 'sources' && (
        <div className="mt-4 space-y-6">
          <div className="overflow-x-auto">
            <h3 className="font-editorial text-lg font-bold text-[#3C0612]">
              Publisher Roster, Live Coverage &amp; Legal Clearance ({sources.length})
            </h3>
            <table className="mt-2 w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] uppercase">
                  <th className="px-2.5 py-2">Newspaper</th>
                  <th className="px-2.5 py-2">Feed Channel</th>
                  <th className="px-2.5 py-2">Coverage (7d)</th>
                  <th className="px-2.5 py-2">Last Sync</th>
                  <th className="px-2.5 py-2">Legal Status</th>
                  <th className="px-2.5 py-2">Active</th>
                  <th className="px-2.5 py-2">Clearance Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DEC9]">
                {sources.map((src) => {
                  const stories7d = Number(src.stories_7d ?? 0);
                  const totalStories = Number(src.total_stories ?? 0);
                  const checkedLabel = src.last_checked_at
                    ? new Date(src.last_checked_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Not synced yet';
                  return (
                    <tr key={src.id}>
                      <td className="px-2.5 py-2 font-bold">
                        {src.name} ({src.language.toUpperCase()})
                      </td>
                      <td className="px-2.5 py-2 text-[#5C4B3B]">{src.direct_rss_status}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 font-bold ${
                            stories7d > 0
                              ? 'bg-[#E5F2E8] text-[#17592B]'
                              : 'bg-[#EFE9DA] text-[#5C4B3B]'
                          }`}
                          title={`${totalStories} total published stories in archive`}
                        >
                          {stories7d} {stories7d === 1 ? 'story' : 'stories'}
                        </span>
                      </td>
                      <td className="px-2.5 py-2">
                        {src.last_error ? (
                          <div className="max-w-[200px] truncate font-semibold text-[#7A1C24]" title={src.last_error}>
                            Error: {src.last_error}
                          </div>
                        ) : src.last_checked_at ? (
                          <span className="font-semibold text-[#17592B]">{checkedLabel}</span>
                        ) : (
                          <span className="text-[#5C4B3B]">{checkedLabel}</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2">
                        <select
                          value={src.legal_status}
                          onChange={(e) =>
                            handleUpdateSource(src, e.target.value as LegalStatus, e.target.value === 'approved' ? src.is_active : false)
                          }
                          className="border border-[#C8BFA8] bg-white px-2 py-1"
                        >
                          <option value="approved">approved</option>
                          <option value="restricted">restricted</option>
                          <option value="inaccessible">inaccessible</option>
                          <option value="pending_review">pending_review</option>
                          <option value="rejected">rejected</option>
                        </select>
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="checkbox"
                          checked={src.is_active}
                          disabled={src.legal_status !== 'approved'}
                          onChange={(e) => handleUpdateSource(src, src.legal_status, e.target.checked)}
                          className="accent-[#3C0612]"
                        />
                      </td>
                      <td className="px-2.5 py-2 text-[#4A3A2A]">{src.clearance_notes}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleCreateSource} className="grid grid-cols-1 gap-2 border border-[#C8BFA8] bg-[#F4F1EA] p-4 md:grid-cols-4">
            <input
              type="text"
              required
              placeholder="New publisher name"
              value={newSourceName}
              onChange={(e) => setNewSourceName(e.target.value)}
              className="border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-xs"
            />
            <select
              value={newSourceLang}
              onChange={(e) => setNewSourceLang(e.target.value as 'en' | 'bn' | 'hi')}
              className="border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="en">English (en)</option>
              <option value="bn">Bengali (bn)</option>
              <option value="hi">Hindi (hi — headline only)</option>
            </select>
            <input
              type="url"
              required
              placeholder="Direct Official RSS URL"
              value={newSourceRss}
              onChange={(e) => setNewSourceRss(e.target.value)}
              className="border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-xs"
            />
            <button type="submit" className="border border-[#3C0612] bg-[#3C0612] px-3 py-1.5 text-xs font-bold text-[#F8E7B4]">
              Add Pending Source
            </button>
          </form>

          {/* Sensitive Story Moderation Queue */}
          <div>
            <h3 className="font-editorial text-lg font-bold text-[#3C0612]">Editorial &amp; 5-Source Sensitive Moderation Queue</h3>
            <div className="mt-2 space-y-2">
              {modStories.filter((s) => s.status !== 'published').length === 0 ? (
                <p className="text-xs italic text-[#5C4B3B]">No stories currently held in sensitive review.</p>
              ) : (
                modStories
                  .filter((s) => s.status !== 'published')
                  .map((st) => (
                    <div key={st.id} className="flex flex-wrap items-center justify-between gap-2 border border-[#7A1C24]/40 bg-[#F4F1EA] p-3 text-xs">
                      <div>
                        <p className="font-bold text-[#1D120A]">{st.headline_en}</p>
                        <p className="text-[#7A1C24]">{st.withheld_reason || 'Flagged for editorial verification.'}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleModerateStory(st.id, 'published')}
                        className="border border-[#17592B] bg-[#17592B] px-3 py-1 font-bold text-white"
                      >
                        Approve &amp; Publish
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GENRES */}
      {tab === 'genres' && (
        <div className="mt-4 space-y-4">
          <form onSubmit={handleCreateGenre} className="flex flex-wrap gap-2 border border-[#C8BFA8] bg-[#F4F1EA] p-3">
            <input
              type="text"
              required
              placeholder="Genre name (English)"
              value={newGenreEn}
              onChange={(e) => setNewGenreEn(e.target.value)}
              className="flex-1 border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Genre name (বাংলা)"
              value={newGenreBn}
              onChange={(e) => setNewGenreBn(e.target.value)}
              className="font-bengali flex-1 border border-[#C8BFA8] bg-white px-2.5 py-1.5 text-xs"
            />
            <button type="submit" className="border border-[#3C0612] bg-[#3C0612] px-4 py-1.5 text-xs font-bold text-[#F8E7B4]">
              Add Genre
            </button>
          </form>

          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] uppercase">
                <th className="px-3 py-2">English Name</th>
                <th className="px-3 py-2">Bengali Name</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {genres.map((g) => (
                <tr key={g.id}>
                  <td className="px-3 py-2 font-bold">{g.name_en}</td>
                  <td lang="bn" className="font-bengali px-3 py-2">
                    {g.name_bn}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => handleDeleteGenre(g)}
                      className="border border-[#7A1C24]/50 bg-white px-2.5 py-1 font-bold text-[#7A1C24] hover:bg-[#3C0612] hover:text-[#F8E7B4]"
                    >
                      Remove &amp; Reassign
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: ISSUE REPORTS */}
      {tab === 'issues' && (
        <div className="mt-4 space-y-2">
          {issues.length === 0 ? (
            <p className="py-8 text-center text-xs italic text-[#5C4B3B]">No reader issue reports submitted yet.</p>
          ) : (
            issues.map((item) => (
              <div key={item.id} className="border border-[#C8BFA8] bg-[#F4F1EA] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-[#3C0612]">
                    {item.issue_type.replace(/_/g, ' ').toUpperCase()} — {item.story_headline || item.story_id}
                  </strong>
                  <span className="font-bold text-[#0B2545]">{item.status}</span>
                </div>
                <p className="mt-1 text-[#1D120A]">{item.description}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[#5C4B3B]">
                  <span>
                    Reported by {item.user_email} • {formatIstTimestamp(item.created_at)}
                  </span>
                  <div className="flex gap-1.5">
                    {(['Pending', 'Under Review', 'Resolved'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleIssueUpdate(item, st)}
                        className="border border-[#C8BFA8] bg-white px-2 py-0.5 font-bold hover:bg-[#3C0612] hover:text-[#F8E7B4]"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 6: AUDIT LOGS */}
      {tab === 'audit' && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b-2 border-[#3C0612] bg-[#EFE9DA] uppercase">
                <th className="px-2.5 py-2">Timestamp (IST)</th>
                <th className="px-2.5 py-2">Actor</th>
                <th className="px-2.5 py-2">Action</th>
                <th className="px-2.5 py-2">Target</th>
                <th className="px-2.5 py-2">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center italic text-[#5C4B3B]">
                    No administrative actions recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-2.5 py-2 whitespace-nowrap">{formatIstTimestamp(log.created_at)}</td>
                    <td className="px-2.5 py-2 font-bold">{log.actor_email}</td>
                    <td className="px-2.5 py-2 text-[#7A1C24]">{log.action}</td>
                    <td className="px-2.5 py-2">
                      {log.target_table}: {log.target_id}
                    </td>
                    <td className="px-2.5 py-2 font-bold text-[#17592B]">{log.outcome}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
