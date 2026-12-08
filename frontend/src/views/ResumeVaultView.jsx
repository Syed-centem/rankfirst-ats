import React, { useEffect, useMemo, useState } from 'react';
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
  Edit3,
  Search,
  Plus,
  HardDrive,
} from 'lucide-react';
import { vaultApi, extractErrorMessage } from '../api/client';
import { profileToTailoredContent } from '../data/defaultProfile';
import {
  RESUME_TYPES,
  listStoredResumes,
  deleteStoredResume,
  computeResumeCompleteness,
} from '../utils/resumeStorage';

export default function ResumeVaultView({
  user,
  onOpenAuth,
  onToast,
  refreshKey,
  onLoadIntoStudio,
  onModifyStoredResume,
  onModifyVaultVersion,
  templates = [],
  onCreateNewResume,
}) {
  const [storedResumes, setStoredResumes] = useState([]);
  const [selectedType, setSelectedType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);

  useEffect(() => {
    setStoredResumes(listStoredResumes());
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

  const availableTypes = useMemo(() => {
    const customTypes = storedResumes.map((r) => r.resumeType).filter(Boolean);
    return ['All', ...Array.from(new Set([...RESUME_TYPES, ...customTypes]))];
  }, [storedResumes]);

  const filteredStoredResumes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return storedResumes.filter((item) => {
      const typeOk = selectedType === 'All' || item.resumeType === selectedType;
      const queryOk =
        !q ||
        (item.title || '').toLowerCase().includes(q) ||
        (item.resumeType || '').toLowerCase().includes(q) ||
        (item.targetRole || '').toLowerCase().includes(q) ||
        (item.templateName || '').toLowerCase().includes(q);
      return typeOk && queryOk;
    });
  }, [storedResumes, selectedType, searchQuery]);

  const handleDownloadStored = async (item, format) => {
    setDownloadingId(`${item.id}-${format}`);
    try {
      const base = (item.title || 'RankFirst-Resume').replace(/[^a-zA-Z0-9_-]+/g, '-');
      const tpl =
        templates.find(
          (t) => t.id === item.templateId || t.templateCode === item.templateCode
        ) || null;
      const content = profileToTailoredContent(item.profileData);
      await vaultApi.exportPreview(format, tpl, content, base);
      onToast?.(`Downloaded ${base}.${format}`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteStored = (item) => {
    const updated = deleteStoredResume(item.id);
    setStoredResumes(updated);
    onToast?.(`Deleted "${item.title}" from Resume Storage.`, 'info');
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

  return (
    <div className="space-y-8">
      {/* Section 1: Resume Storage by Type (Always Accessible) */}
      <div className="space-y-4">
        <div className="studio-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <HardDrive className="w-5 h-5 text-emerald-400" />
                Resume Storage
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
                  {storedResumes.length} saved
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Access your saved resumes organized by role/type — download in 5 formats, modify in Master Profile Studio, or delete anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCreateNewResume?.()}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Create New Resume
            </button>
          </div>

          {/* Resume Type Filter Bar + Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex flex-wrap gap-1.5">
              {availableTypes.map((typeName) => {
                const count =
                  typeName === 'All'
                    ? storedResumes.length
                    : storedResumes.filter((r) => r.resumeType === typeName).length;
                if (typeName !== 'All' && count === 0 && !RESUME_TYPES.slice(0, 4).includes(typeName)) {
                  return null;
                }
                const active = selectedType === typeName;
                return (
                  <button
                    key={typeName}
                    type="button"
                    onClick={() => setSelectedType(typeName)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition inline-flex items-center gap-1.5 ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                        : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span>{typeName}</span>
                    <span className="font-mono text-[10px] opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search saved resumes..."
                className="w-full bg-slate-900 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filteredStoredResumes.length === 0 ? (
          <div className="studio-panel rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-slate-300 font-semibold">
              {storedResumes.length === 0
                ? 'No resumes saved in Storage yet.'
                : `No stored resumes found in "${selectedType}".`}
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Build your resume in <span className="text-indigo-400 font-semibold">Master Profile</span> and click{' '}
              <span className="text-emerald-400 font-semibold">Save to Storage</span> to organize versions by resume type.
            </p>
            <button
              type="button"
              onClick={() => onCreateNewResume?.()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Go to Master Profile Studio
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {filteredStoredResumes.map((item, idx) => {
              const completeness = computeResumeCompleteness(item.profileData);
              const candidateName = item.profileData?.personalInfo?.fullName || 'Candidate';
              const updatedLabel = item.updatedAt
                ? new Date(item.updatedAt).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="studio-panel studio-card-hover rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-white">{item.title}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                          {item.resumeType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {candidateName} {item.targetRole ? `· ${item.targetRole}` : ''} · Template {item.templateCode} ({item.templateName})
                      </p>
                      {updatedLabel && (
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          Updated {updatedLabel} · Completeness {completeness}%
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onModifyStoredResume?.(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/35 text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1 transition"
                        title="Load into Master Profile Studio to modify"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Modify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteStored(item)}
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition"
                        title="Delete from Storage"
                        aria-label={`Delete ${item.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Stats Strip */}
                  <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                    {[
                      ['Skills', (item.profileData?.technicalSkills || []).reduce((acc, g) => acc + (g.skills?.length || 0), 0)],
                      ['Projects', (item.profileData?.projects || []).length],
                      ['Experience', (item.profileData?.experience || []).length],
                      ['Certs', (item.profileData?.certifications || []).length],
                    ].map(([label, count]) => (
                      <div key={label} className="bg-slate-900/80 border border-white/5 rounded-xl p-2">
                        <div className="text-[10px] text-slate-400">{label}</div>
                        <div className="font-mono text-sm font-bold text-slate-100">{count}</div>
                      </div>
                    ))}
                  </div>

                  {/* 5-Format Download Bar */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                    {[
                      { fmt: 'pdf', label: 'PDF', icon: Download, primary: true },
                      { fmt: 'docx', label: 'DOCX', icon: FileText },
                      { fmt: 'txt', label: 'TXT', icon: FileType },
                      { fmt: 'tex', label: 'LaTeX', icon: FileCode },
                      { fmt: 'json', label: 'JSON', icon: FileJson },
                    ].map(({ fmt, label, icon: Icon, primary }) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => handleDownloadStored(item, fmt)}
                        disabled={downloadingId !== null}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                          primary
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10'
                        }`}
                      >
                        {downloadingId === `${item.id}-${fmt}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Icon className="w-3.5 h-3.5" />
                        )}
                        {label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Cloud MySQL Tailored Resumes Vault */}
      <div className="space-y-4">
        <div className="studio-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FolderArchive className="w-5 h-5 text-indigo-400" />
              Cloud MySQL Tailored Vault
            </h2>
            <p className="text-xs text-slate-400">
              Company-specific ATS-ranked resume versions from JD Gap Studio stored in MySQL with 5-format downloads.
            </p>
          </div>
          {user ? (
            <button
              onClick={loadVault}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white"
            >
              Refresh Vault
            </button>
          ) : (
            <button
              onClick={onOpenAuth}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              Sign In for Cloud Sync
            </button>
          )}
        </div>

        {!user ? (
          <div className="studio-panel rounded-2xl p-6 text-center text-xs text-slate-400">
            Sign in to also sync JD-tailored versions to MySQL across devices. Local Resume Storage above works anytime without signing in.
          </div>
        ) : loading ? (
          <div className="studio-panel rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-400" /> Loading your cloud versions...
          </div>
        ) : versions.length === 0 ? (
          <div className="studio-panel rounded-2xl p-8 text-center text-sm text-slate-400">
            No cloud tailored resume versions saved yet. Open the <span className="text-indigo-400 font-semibold">JD Gap &amp; Consent</span> studio to build one!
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
                    {v.tailoredContent && (
                      <button
                        onClick={() => onModifyVaultVersion?.(v)}
                        className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold inline-flex items-center gap-1"
                        title="Modify in Master Profile Studio"
                      >
                        <Edit3 className="w-3 h-3" /> Modify
                      </button>
                    )}
                    <button
                      onClick={() => onLoadIntoStudio?.(v)}
                      className="px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1"
                      title="Open in JD Studio"
                    >
                      JD Studio <ArrowUpRight className="w-3 h-3" />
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
                      {downloadingId === `${v.id}-${fmt}` ? (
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
    </div>
  );
}
