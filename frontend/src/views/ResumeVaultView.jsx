import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  FolderArchive,
  Download,
  FileText,
  FileType,
  FileCode,
  FileJson,
  Trash2,
  Lock,
  Loader2,
  Award,
  ArrowUpRight,
} from 'lucide-react';
import { vaultApi, extractErrorMessage } from '../api/client';

export default function ResumeVaultView({ user, onOpenAuth, onToast, refreshKey, onLoadIntoStudio }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    if (user) {
      loadVault();
    } else {
      setVersions([]);
    }
  }, [user, refreshKey]);

  const loadVault = async () => {
    setLoading(true);
    try {
      const list = await vaultApi.list();
      setVersions(list);
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (v, format) => {
    setDownloadingId(`${v.id}-${format}`);
    try {
      const base = (v.versionTitle || 'RankFirst-Resume').replace(/[^a-zA-Z0-9_-]+/g, '-');
      await vaultApi.exportSaved(v.id, format, base);
      onToast?.(`Downloaded ${base}.${format}`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (id) => {
    try {
      await vaultApi.remove(id);
      setVersions((prev) => prev.filter((v) => v.id !== id));
      onToast?.('Removed version from Tailored Vault.', 'info');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    }
  };

  if (!user) {
    return (
      <div className="studio-panel rounded-2xl p-10 text-center max-w-xl mx-auto my-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-indigo-400" />
        </div>
        <h2 className="text-xl font-bold text-white">Sign In to Access Your Tailored Resumes Vault</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Your Vault permanently stores every company & JD-specific resume version with its ATS priority rank, gap
          consent decisions, and 1-click exports in PDF, DOCX, TXT, LaTeX, and JSON.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition"
        >
          Sign In / Try 1-Click Demo Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FolderArchive className="w-5 h-5 text-indigo-400" />
            My Tailored Resumes Vault
          </h2>
          <p className="text-xs text-slate-400">
            Company-specific ATS-ranked resume versions stored in MySQL with 1-click 5-format downloads.
          </p>
        </div>
        <button
          onClick={loadVault}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white"
        >
          Refresh Vault
        </button>
      </div>

      {loading ? (
        <div className="studio-panel rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading your saved versions...
        </div>
      ) : versions.length === 0 ? (
        <div className="studio-panel rounded-2xl p-10 text-center text-sm text-slate-400">
          No tailored resume versions saved yet. Open the <span className="text-indigo-400 font-semibold">JD Gap Studio</span> and click{' '}
          <span className="text-emerald-400 font-semibold">Build & Save</span>!
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {versions.map((v, idx) => (
            <motion.div
              key={v.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              className="studio-panel studio-card-hover rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-white">{v.versionTitle}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                        v.priorityRankTier === '#1_TOP_PRIORITY'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {v.priorityRankTier}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {v.targetJobTitle} {v.targetCompany ? `@ ${v.targetCompany}` : ''} · Template {v.templateCode} ({v.templateName})
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onLoadIntoStudio?.(v)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1"
                    title="Open in live builder"
                  >
                    Open <ArrowUpRight className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleDelete(v.id)}
                    className="text-slate-500 hover:text-red-400 p-1 transition"
                    title="Delete version"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Score Metrics */}
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['Overall', v.atsOverallScore, 'text-emerald-400', 'bg-emerald-500'],
                  ['Keywords', v.keywordMatchScore, 'text-indigo-300', 'bg-indigo-500'],
                  ['Impact', v.impactScore, 'text-sky-300', 'bg-sky-400'],
                  ['Parser', v.parsabilityScore, 'text-amber-300', 'bg-amber-400'],
                ].map(([label, val, color, bar]) => (
                  <div key={label} className="bg-slate-900/80 border border-white/5 rounded-xl p-2 space-y-1">
                    <div className="text-[10px] text-slate-400">{label}</div>
                    <div className={`font-mono text-sm font-bold ${color}`}>{val}%</div>
                    <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div className={`h-full ${bar}`} style={{ width: `${Math.min(100, val)}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Consent Decisions Log */}
              {v.missingGapDecisions?.length > 0 && (
                <div className="text-[11px] bg-slate-900/60 border border-white/5 rounded-xl p-2.5">
                  <span className="text-slate-400 font-semibold inline-flex items-center gap-1">
                    <Award className="w-3 h-3 text-indigo-400" /> Gap Consent Actions:
                  </span>{' '}
                  <span className="text-slate-300">
                    {v.missingGapDecisions
                      .filter((d) => d.action !== 'SKIP')
                      .map((d) => d.keyword)
                      .join(', ') || 'No gaps added'}
                  </span>
                </div>
              )}

              {/* 5-Format Download Bar */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                {[
                  { fmt: 'pdf', label: 'PDF', icon: Download, primary: true },
                  { fmt: 'docx', label: 'DOCX', icon: FileText },
                  { fmt: 'txt', label: 'TXT', icon: FileType },
                  { fmt: 'tex', label: 'LaTeX', icon: FileCode },
                  { fmt: 'json', label: 'JSON', icon: FileJson },
                ].map(({ fmt, label, icon: Icon, primary }) => (
                  <button
                    key={fmt}
                    onClick={() => handleDownload(v, fmt)}
                    disabled={downloadingId !== null}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                      primary
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10'
                    }`}
                  >
                    {downloadingId === `${v.id}-${formatFmt(fmt)}` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Icon className="w-3.5 h-3.5" />
                    )}
                    {label}
                  </button>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatFmt(f) {
  return f;
}
