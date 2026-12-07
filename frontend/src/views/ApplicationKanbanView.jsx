import React, { useEffect, useState } from 'react';
import {
  Kanban,
  Plus,
  Trash2,
  Loader2,
  Eye,
  Download,
  ExternalLink,
  Copy,
  FileText,
  ArrowRight,
  Lock,
  Briefcase,
} from 'lucide-react';
import { kanbanApi, shareApi, vaultApi, extractErrorMessage } from '../api/client';

const COLUMNS = [
  { id: 'SAVED', label: 'Saved', color: 'border-slate-500/40 bg-slate-900/60', badge: 'bg-slate-700 text-slate-200' },
  { id: 'APPLIED', label: 'Applied', color: 'border-indigo-500/40 bg-indigo-950/20', badge: 'bg-indigo-600/30 text-indigo-200' },
  { id: 'INTERVIEWING', label: 'Interviewing', color: 'border-amber-500/40 bg-amber-950/20', badge: 'bg-amber-600/30 text-amber-200' },
  { id: 'OFFER', label: 'Offer', color: 'border-emerald-500/40 bg-emerald-950/20', badge: 'bg-emerald-600/30 text-emerald-200' },
];

export default function ApplicationKanbanView({ user, onOpenAuth, onToast }) {
  const [apps, setApps] = useState([]);
  const [shares, setShares] = useState([]);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [company, setCompany] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [status, setStatus] = useState('SAVED');
  const [resumeVersionId, setResumeVersionId] = useState('');
  const [coverLetterText, setCoverLetterText] = useState('');
  const [notes, setNotes] = useState('');

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [appList, shareList, vaultList] = await Promise.all([
        kanbanApi.list(),
        shareApi.listMine(),
        vaultApi.list(),
      ]);
      setApps(appList || []);
      setShares(shareList || []);
      setVersions(vaultList || []);
      if (vaultList?.length && !resumeVersionId) {
        setResumeVersionId(String(vaultList[0].id));
      }
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      const vObj = versions.find((v) => String(v.id) === String(resumeVersionId));
      const created = await kanbanApi.create({
        company,
        roleTitle,
        status,
        resumeVersionId: vObj?.id || null,
        resumeVersionTitle: vObj?.versionTitle || '',
        coverLetterText,
        notes,
        appliedDate: new Date().toISOString().slice(0, 10),
      });
      setApps((prev) => [created, ...prev]);
      setCompany('');
      setRoleTitle('');
      setCoverLetterText('');
      setNotes('');
      setShowAdd(false);
      onToast?.(`Added ${created.company} (${created.status}) to Kanban Tracker!`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    }
  };

  const handleMoveStatus = async (app, nextStatus) => {
    try {
      const updated = await kanbanApi.update(app.id, { status: nextStatus });
      setApps((prev) => prev.map((a) => (a.id === app.id ? updated : a)));
      onToast?.(`Moved ${app.company} to ${nextStatus}`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteApp = async (id) => {
    try {
      await kanbanApi.remove(id);
      setApps((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    }
  };

  const handleRevokeShare = async (id) => {
    try {
      await shareApi.revoke(id);
      setShares((prev) => prev.filter((s) => s.id !== id));
      onToast?.('Revoked shared web resume link.', 'info');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    }
  };

  if (!user) {
    return (
      <div className="studio-panel rounded-2xl p-10 text-center max-w-xl mx-auto space-y-4">
        <Lock className="w-10 h-10 text-indigo-400 mx-auto" />
        <h2 className="text-lg font-bold text-white">Application Kanban Tracker & Recruiter Link Analytics</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Sign in or create a verified account to track applications across Saved, Applied, Interviewing, and Offer — linked to exact resume versions, cover letters, and live `/r/:slug` recruiter view counts.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white"
        >
          Sign In / Create Verified Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Add Application */}
      <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Kanban className="w-4 h-4 text-indigo-400" />
            Application Kanban Board · Linked Resume Versions & Cover Letters
          </h2>
          <p className="text-xs text-slate-400">
            Track every company pipeline stage alongside your shareable `/r/:slug` recruiter view & download metrics.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Track New Application
          </button>
        </div>
      </div>

      {showAdd && (
        <form onSubmit={handleCreate} className="studio-panel rounded-2xl p-5 space-y-3 border border-indigo-500/35">
          <div className="grid sm:grid-cols-4 gap-3 text-xs">
            <input
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company (e.g. Stripe)"
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            />
            <input
              required
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Role Title (e.g. Backend SDE-1)"
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            />
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            >
              {COLUMNS.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select
              value={resumeVersionId}
              onChange={(e) => setResumeVersionId(e.target.value)}
              className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white"
            >
              <option value="">Master Profile (Default)</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>{v.versionTitle}</option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <textarea
              rows={2}
              value={coverLetterText}
              onChange={(e) => setCoverLetterText(e.target.value)}
              placeholder="Linked Cover Letter / Referral Message..."
              className="bg-slate-900 border border-white/10 rounded-xl p-2.5 text-slate-200"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Interview rounds, recruiter contact, or prep notes..."
              className="bg-slate-900 border border-white/10 rounded-xl p-2.5 text-slate-200"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 rounded-xl bg-slate-800 text-xs text-slate-300">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white">
              Add Application
            </button>
          </div>
        </form>
      )}

      {/* 4 Kanban Columns */}
      {loading ? (
        <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-400" /> Loading Kanban board...
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
          {COLUMNS.map((col, colIdx) => {
            const colApps = apps.filter((a) => a.status === col.id);
            return (
              <div key={col.id} className={`rounded-2xl border p-3.5 space-y-3 min-h-[280px] ${col.color}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">{col.label}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${col.badge}`}>
                    {colApps.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colApps.map((app) => (
                    <div key={app.id} className="bg-[#0B1120] border border-white/10 rounded-xl p-3 space-y-2 shadow">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            {app.company}
                          </div>
                          <div className="text-[11px] text-slate-300">{app.roleTitle}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteApp(app.id)}
                          className="text-slate-500 hover:text-rose-400"
                          title="Delete card"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {app.resumeVersionTitle && (
                        <div className="text-[10px] px-2 py-1 rounded bg-indigo-500/10 border border-indigo-500/25 text-indigo-200 inline-flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {app.resumeVersionTitle}
                        </div>
                      )}

                      {app.notes && <p className="text-[10.5px] text-slate-400 line-clamp-2">{app.notes}</p>}

                      {/* Quick Stage Switcher */}
                      <div className="flex flex-wrap items-center justify-between gap-1 pt-1.5 border-t border-white/5">
                        <span className="text-[9.5px] text-slate-500 font-mono">{app.appliedDate || 'Draft'}</span>
                        <div className="flex gap-1">
                          {COLUMNS.filter((c) => c.id !== col.id).map((target) => (
                            <button
                              key={target.id}
                              type="button"
                              onClick={() => handleMoveStatus(app, target.id)}
                              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-indigo-600 text-[9px] text-slate-300 hover:text-white inline-flex items-center gap-0.5"
                              title={`Move to ${target.label}`}
                            >
                              <ArrowRight className="w-2.5 h-2.5" /> {target.label.slice(0, 5)}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Shareable Live Web Resumes + Recruiter View Analytics */}
      <div className="studio-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Published Live Web Resumes (/r/:slug Analytics)</h3>
            <p className="text-xs text-slate-400">
              Publish from any Preview toolbar (&quot;Publish /r/ Link&quot;) to track recruiter views &amp; PDF downloads in real time.
            </p>
          </div>
          <span className="font-mono text-xs text-sky-300">{shares.length} Active Link(s)</span>
        </div>

        {shares.length === 0 ? (
          <div className="text-xs text-slate-400 bg-slate-900/60 border border-white/5 rounded-xl p-4">
            No live web resume links published yet. Click &quot;Publish /r/ Link&quot; above any Live Resume Preview!
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {shares.map((s) => (
              <div key={s.id} className="bg-slate-900/80 border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{s.title}</div>
                  <div className="text-[11px] font-mono text-sky-300">/r/{s.slug}</div>
                  <div className="flex items-center gap-3 mt-1 text-[10.5px] text-slate-400">
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                      <Eye className="w-3 h-3" /> {s.viewCount} views
                    </span>
                    <span className="inline-flex items-center gap-1 text-indigo-300 font-semibold">
                      <Download className="w-3 h-3" /> {s.downloadCount} downloads
                    </span>
                    {s.lastViewedAt && (
                      <span className="truncate">Last opened: {new Date(s.lastViewedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${window.location.origin}/r/${s.slug}`);
                      onToast?.('Copied public link!', 'success');
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    title="Copy URL"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={`/r/${s.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white"
                    title="Open Public Page"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleRevokeShare(s.id)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600/30 text-rose-300"
                    title="Revoke link"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
