import React, { useState, useRef, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  FileText,
  Cpu,
  Briefcase,
  FolderGit2,
  GraduationCap,
  Award,
  Languages,
  UploadCloud,
  Save,
  Plus,
  Trash2,
  Loader2,
  Wand2,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Sparkles,
  History,
  RotateCcw,
  CopyPlus,
  GripVertical,
  BookmarkPlus,
  FolderArchive,
} from 'lucide-react';
import LivePaperCanvas from '../components/LivePaperCanvas';
import LiveScoreBanner from '../components/LiveScoreBanner';
import AiCoWriterModal from '../components/AiCoWriterModal';
import DiffViewer from '../components/DiffViewer';
import { rescueApi, profileApi, advisorApi, extractErrorMessage } from '../api/client';
import { profileToTailoredContent, EMPTY_BLANK_PROFILE } from '../data/defaultProfile';
import { validateMasterProfile } from '../utils/validation';
import { RESUME_TYPES, saveStoredResume } from '../utils/resumeStorage';

const TABS = [
  { id: 'personal', label: 'Personal', icon: User },
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'skills', label: 'Skills', icon: Cpu },
  { id: 'experience', label: 'Experience & Internships', icon: Briefcase },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'certs', label: 'Awards & Langs', icon: Award },
  { id: 'order', label: 'Section Order', icon: Languages },
];

const DEFAULT_ORDER = [
  'SUMMARY',
  'TECHNICAL_SKILLS',
  'PROJECTS',
  'EXPERIENCE',
  'EDUCATION',
  'CERTIFICATIONS',
  'ACHIEVEMENTS',
  'LANGUAGES',
];

const ROLE_CLONE_PRESETS = {
  SDE: {
    label: 'SDE Backend',
    targetRole: 'Software Development Engineer (Backend)',
    headline: 'Backend Software Engineer | Java, Spring Boot, Microservices & System Design',
    order: ['SUMMARY', 'TECHNICAL_SKILLS', 'EXPERIENCE', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS'],
  },
  FULLSTACK: {
    label: 'Full-Stack',
    targetRole: 'Full-Stack Software Engineer',
    headline: 'Full-Stack Engineer | React, TypeScript, Spring Boot & Cloud-Native SQL',
    order: ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS'],
  },
  DATA_AI: {
    label: 'Data / AI',
    targetRole: 'AI / Machine Learning Engineer',
    headline: 'AI & Data Engineer | Python, LLM Pipelines, RAG & Distributed Analytics',
    order: ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS'],
  },
  PRODUCT: {
    label: 'Product',
    targetRole: 'Associate Product Manager',
    headline: 'Product Builder | User Research, Metrics-Driven Roadmaps & Technical Execution',
    order: ['SUMMARY', 'EXPERIENCE', 'PROJECTS', 'TECHNICAL_SKILLS', 'EDUCATION', 'ACHIEVEMENTS', 'CERTIFICATIONS'],
  },
};

export default function MasterProfileStudio({
  profile,
  setProfile: onSetProfile,
  selectedTemplate,
  user,
  onOpenAuth,
  onToast,
  paperConfig,
  onPaperConfigChange,
  onOpenInterviewPrep,
  editingStoredResume,
  onEditingStoredResumeChange,
  onStoredResumeSaved,
  onOpenStorage,
}) {
  const [activeTab, setActiveTab] = useState('personal');
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle'); // idle | dirty | saving | saved | error
  const [syncError, setSyncError] = useState('');
  const [enhancerTarget, setEnhancerTarget] = useState(null); // { kind: 'exp'|'proj', itemIdx, bulletIdx, text, techContext }
  const [rewriteData, setRewriteData] = useState(null);
  const [rewriting, setRewriting] = useState(false);
  const [bulletTone, setBulletTone] = useState('MAKE_STRONGER');
  const [selectedDiffIdx, setSelectedDiffIdx] = useState(0);

  const [coWriterOpen, setCoWriterOpen] = useState(false);
  const [coWriterMode, setCoWriterMode] = useState('summary');
  const [coWriterTarget, setCoWriterTarget] = useState(null); // { kind, idx } for notes insertion

  const [historyOpen, setHistoryOpen] = useState(false);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [storageTitle, setStorageTitle] = useState('');
  const [storageType, setStorageType] = useState(RESUME_TYPES[0]);
  const [snapshots, setSnapshots] = useState(() => {
    try {
      const raw = localStorage.getItem('rf_profile_snapshots');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [dragIdx, setDragIdx] = useState(null);

  const fileRef = useRef(null);
  const userEditedRef = useRef(false);
  const lastSnapshotAtRef = useRef(0);

  const validation = useMemo(() => validateMasterProfile(profile), [profile]);

  const recordSnapshot = (label, snapshotProfile) => {
    const entry = {
      id: Date.now(),
      label,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      data: JSON.parse(JSON.stringify(snapshotProfile)),
    };
    setSnapshots((prev) => {
      const next = [entry, ...prev].slice(0, 15);
      try {
        localStorage.setItem('rf_profile_snapshots', JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const handleUndo = () => {
    if (!snapshots.length) {
      onToast?.('No earlier snapshot to undo to yet.', 'info');
      return;
    }
    const [latest, ...rest] = snapshots;
    setSnapshots(rest);
    try {
      localStorage.setItem('rf_profile_snapshots', JSON.stringify(rest));
    } catch {}
    userEditedRef.current = true;
    onSetProfile(latest.data);
    onToast?.(`Restored snapshot from ${latest.timestamp} (${latest.label})`, 'success');
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshots]);

  const markEdited = () => {
    userEditedRef.current = true;
    setSyncStatus('dirty');
  };

  const setProfile = (val) => {
    markEdited();
    const now = Date.now();
    if (now - lastSnapshotAtRef.current > 8000) {
      lastSnapshotAtRef.current = now;
      recordSnapshot('Auto Edit', profile);
    }
    onSetProfile(val);
  };

  useEffect(() => {
    if (!user || !userEditedRef.current) return;
    if (validation.hasBlockingErrors) {
      setSyncStatus('error');
      return;
    }
    const timer = setTimeout(async () => {
      setSyncStatus('saving');
      setSyncError('');
      try {
        await profileApi.save(profile);
        userEditedRef.current = false;
        setSyncStatus('saved');
      } catch (err) {
        setSyncStatus('error');
        setSyncError(extractErrorMessage(err));
      }
    }, 1400);
    return () => clearTimeout(timer);
  }, [profile, user, validation.hasBlockingErrors]);

  const completeness = useMemo(() => {
    let score = 0;
    const info = profile.personalInfo || {};
    if (info.fullName) score += 12;
    if (info.email) score += 12;
    if (info.phone) score += 10;
    if (info.linkedinUrl || info.githubUrl) score += 10;
    if (profile.summaryText?.trim()) score += 12;
    if (profile.technicalSkills?.length) score += 14;
    if (profile.projects?.length || profile.experience?.length) score += 18;
    if (profile.education?.length) score += 12;
    return Math.min(100, score);
  }, [profile]);

  const updateInfo = (field, val) => {
    markEdited();
    setProfile((prev) => ({
      ...prev,
      personalInfo: { ...(prev.personalInfo || {}), [field]: val },
    }));
  };

  const handleImportResume = async (file) => {
    if (!file) return;
    setImporting(true);
    try {
      const res = await rescueApi.uploadFile(file);
      if (res?.parsedProfile) {
        markEdited();
        setProfile(res.parsedProfile);
        onToast?.(`Imported & auto-filled sections from "${res.fileName}"!`, 'success');
      }
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setImporting(false);
    }
  };

  const openStorageModal = () => {
    setStorageTitle(
      editingStoredResume?.title ||
        profile?.personalInfo?.headline ||
        profile?.targetRole ||
        `${profile?.personalInfo?.fullName || 'My'} Resume`
    );
    setStorageType(editingStoredResume?.resumeType || RESUME_TYPES[0]);
    setStorageModalOpen(true);
  };

  const handleSaveToStorage = (asNewCopy = false) => {
    const cleanTitle =
      storageTitle.trim() ||
      profile?.personalInfo?.headline ||
      profile?.targetRole ||
      'Saved Resume';
    const { savedItem } = saveStoredResume({
      id: asNewCopy ? null : editingStoredResume?.id || null,
      title: cleanTitle,
      resumeType: storageType,
      targetRole: profile?.targetRole || profile?.personalInfo?.headline || '',
      templateId: selectedTemplate?.id || null,
      templateCode: selectedTemplate?.templateCode || 'TPL-01',
      templateName: selectedTemplate?.name || 'Classic ATS',
      profileData: profile,
    });
    onEditingStoredResumeChange?.({
      id: savedItem.id,
      title: savedItem.title,
      resumeType: savedItem.resumeType,
    });
    onStoredResumeSaved?.();
    setStorageModalOpen(false);
    onToast?.(
      asNewCopy || !editingStoredResume
        ? `Saved "${savedItem.title}" (${savedItem.resumeType}) to Resume Storage!`
        : `Updated "${savedItem.title}" in Resume Storage!`,
      'success'
    );
  };

  const handleSaveToDb = async () => {
    if (validation.hasBlockingErrors) {
      onToast?.(validation.errors[0], 'error');
      setActiveTab('personal');
      return;
    }
    if (!user) {
      onToast?.('Sign in to persist your Master Profile to MySQL (or continue in Guest Mode).', 'info');
      onOpenAuth();
      return;
    }
    setSaving(true);
    setSyncStatus('saving');
    try {
      const saved = await profileApi.save(profile);
      userEditedRef.current = false;
      onSetProfile(saved);
      setSyncStatus('saved');
      onToast?.('Master Profile saved to MySQL!', 'success');
    } catch (err) {
      setSyncStatus('error');
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const openBulletEnhancer = async (kind, itemIdx, bulletIdx, text, techContext, tone = 'MAKE_STRONGER') => {
    setEnhancerTarget({ kind, itemIdx, bulletIdx, text, techContext });
    setBulletTone(tone);
    setSelectedDiffIdx(0);
    setRewriting(true);
    setRewriteData(null);
    try {
      const res = await advisorApi.rewriteBullet(text, profile.targetRole, techContext, tone, '');
      setRewriteData(res);
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setRewriting(false);
    }
  };

  const handleRoleClone = (presetKey) => {
    const preset = ROLE_CLONE_PRESETS[presetKey];
    if (!preset) return;
    recordSnapshot(`Before ${preset.label} Clone`, profile);
    setProfile((prev) => ({
      ...prev,
      targetRole: preset.targetRole,
      personalInfo: { ...(prev.personalInfo || {}), headline: preset.headline },
      sectionOrder: preset.order,
    }));
    onToast?.(`Cloned active view for "${preset.targetRole}" (previous state saved in Time-Machine).`, 'success');
  };

  const handleQuickFix = (action) => {
    if (action === 'OPEN_SUMMARY_WIZARD') {
      setCoWriterMode('summary');
      setCoWriterOpen(true);
    } else if (action === 'OPEN_SKILL_SUGGEST') {
      setCoWriterMode('skills');
      setCoWriterOpen(true);
    } else if (action === 'JUMP_EXPERIENCE') {
      setActiveTab('experience');
    } else if (action === 'JUMP_CONTACT') {
      setActiveTab('personal');
    }
  };

  const handleCoWriterAddSkill = (category, skillName) => {
    recordSnapshot('Before AI Skill Add', profile);
    setProfile((prev) => {
      const existingGroups = [...(prev.technicalSkills || [])];
      const idx = existingGroups.findIndex((g) => g.category?.toLowerCase() === category.toLowerCase());
      if (idx >= 0) {
        const list = existingGroups[idx].skills || [];
        if (!list.includes(skillName)) {
          existingGroups[idx] = { ...existingGroups[idx], skills: [...list, skillName] };
        }
      } else {
        existingGroups.push({ category, skills: [skillName] });
      }
      return { ...prev, technicalSkills: existingGroups };
    });
    onToast?.(`Added "${skillName}" under ${category}`, 'success');
  };

  const handleCoWriterInsertBullets = (newBullets) => {
    if (!newBullets?.length) return;
    recordSnapshot('Before AI Bullet Insert', profile);
    const tgt = coWriterTarget;
    if (tgt?.kind === 'exp' && profile.experience?.[tgt.idx]) {
      const next = [...profile.experience];
      next[tgt.idx] = { ...next[tgt.idx], bullets: [...(next[tgt.idx].bullets || []), ...newBullets] };
      setProfile((p) => ({ ...p, experience: next }));
    } else if (tgt?.kind === 'proj' && profile.projects?.[tgt.idx]) {
      const next = [...profile.projects];
      next[tgt.idx] = { ...next[tgt.idx], bullets: [...(next[tgt.idx].bullets || []), ...newBullets] };
      setProfile((p) => ({ ...p, projects: next }));
    } else if (profile.projects?.length) {
      const next = [...profile.projects];
      next[0] = { ...next[0], bullets: [...(next[0].bullets || []), ...newBullets] };
      setProfile((p) => ({ ...p, projects: next }));
    }
    onToast?.(`Added ${newBullets.length} XYZ bullet(s)! Replace [Insert Metric] with your numbers.`, 'success');
  };

  const applyBulletVariant = (newBullet) => {
    if (!enhancerTarget) return;
    const { kind, itemIdx, bulletIdx } = enhancerTarget;
    if (kind === 'exp') {
      const next = [...(profile.experience || [])];
      const bullets = [...(next[itemIdx].bullets || [])];
      bullets[bulletIdx] = newBullet;
      next[itemIdx] = { ...next[itemIdx], bullets };
      setProfile((p) => ({ ...p, experience: next }));
    } else {
      const next = [...(profile.projects || [])];
      const bullets = [...(next[itemIdx].bullets || [])];
      bullets[bulletIdx] = newBullet;
      next[itemIdx] = { ...next[itemIdx], bullets };
      setProfile((p) => ({ ...p, projects: next }));
    }
    onToast?.('Applied quantified STAR-method bullet!', 'success');
    setEnhancerTarget(null);
    setRewriteData(null);
  };

  const moveSection = (idx, dir) => {
    const curr = profile.sectionOrder?.length ? [...profile.sectionOrder] : [...DEFAULT_ORDER];
    const target = idx + dir;
    if (target < 0 || target >= curr.length) return;
    [curr[idx], curr[target]] = [curr[target], curr[idx]];
    setProfile((p) => ({ ...p, sectionOrder: curr }));
  };

  const sectionOrderList = profile.sectionOrder?.length ? profile.sectionOrder : DEFAULT_ORDER;
  const liveContent = profileToTailoredContent(profile);

  return (
    <div className="grid xl:grid-cols-12 gap-5 items-start">
      {/* Left Studio Form */}
      <div className="xl:col-span-6 space-y-4">
        <LiveScoreBanner profile={profile} template={selectedTemplate} onQuickFix={handleQuickFix} />

        {/* Top Legacy Resume Auto-Fill + Role Clones + Version Time-Machine */}
        <div className="studio-panel studio-glow-border rounded-2xl p-4 space-y-3 bg-gradient-to-r from-indigo-950/50 via-slate-900 to-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">Master Career Profile & Legacy Importer</h2>
              <p className="text-xs text-slate-400">
                {user ? 'Real-time MySQL sync active.' : 'Zero-Signup Instant Sandbox active (auto-saved locally).'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={!snapshots.length}
                className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1"
                title="Undo last edit (Ctrl/Cmd+Z)"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Undo
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-amber-300 inline-flex items-center gap-1"
                title="Visual Version History Time-Machine"
              >
                <History className="w-3.5 h-3.5" /> {snapshots.length}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleImportResume(f);
                }}
              />
              <button
                type="button"
                disabled={importing}
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              >
                {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5 text-indigo-400" />}
                Import File
              </button>
              <button
                type="button"
                onClick={() => {
                  recordSnapshot('Before Blank Resume', profile);
                  setProfile(JSON.parse(JSON.stringify(EMPTY_BLANK_PROFILE)));
                  onToast?.('Cleared to a blank profile — enter only what you want on your resume!', 'info');
                }}
                className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white"
                title="Start from a completely blank profile with zero default dates"
              >
                Blank
              </button>
              <button
                type="button"
                onClick={openStorageModal}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition shadow-sm shadow-emerald-600/30"
                title="Save this created resume by type into Resume Storage"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                {editingStoredResume ? 'Update Storage' : 'Save to Storage'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveToDb}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition shadow-sm shadow-indigo-600/30"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save
              </button>
            </div>
          </div>

          {editingStoredResume && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-200">
                <FolderArchive className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Modifying stored resume: <strong className="text-white">{editingStoredResume.title}</strong>{' '}
                  <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 font-mono text-[10px]">
                    {editingStoredResume.resumeType}
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openStorageModal}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStorage?.()}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold"
                >
                  Open Storage
                </button>
                <button
                  type="button"
                  onClick={() => onEditingStoredResumeChange?.(null)}
                  className="px-2 py-1 rounded-lg text-slate-400 hover:text-white text-[11px]"
                  title="Stop editing this stored copy"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* 1-Click Role Clones Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 mr-1">
              <CopyPlus className="w-3.5 h-3.5 text-indigo-400" /> 1-Click Role Clone:
            </span>
            {Object.entries(ROLE_CLONE_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleRoleClone(key)}
                className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-400/50 text-[11px] font-semibold text-slate-200 transition"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Version History Time-Machine Drawer */}
          {historyOpen && (
            <div className="p-3 rounded-xl bg-slate-950/90 border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Version History Time-Machine
                </span>
                <button
                  type="button"
                  onClick={() => {
                    recordSnapshot('Manual Checkpoint', profile);
                    onToast?.('Saved manual checkpoint!', 'success');
                  }}
                  className="px-2 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-semibold"
                >
                  + Save Checkpoint
                </button>
              </div>
              {snapshots.length === 0 ? (
                <div className="text-[11px] text-slate-400">Edits automatically create checkpoints here for instant rollback.</div>
              ) : (
                <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                  {snapshots.map((snap) => (
                    <div key={snap.id} className="flex items-center justify-between bg-slate-900 rounded-lg px-2.5 py-1.5 text-[11px]">
                      <div>
                        <span className="font-semibold text-white">{snap.label}</span>
                        <span className="text-slate-400 ml-2 font-mono text-[10px]">{snap.timestamp}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSetProfile(snap.data);
                          userEditedRef.current = true;
                          setHistoryOpen(false);
                          onToast?.(`Rolled back to ${snap.label} (${snap.timestamp})`, 'success');
                        }}
                        className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-semibold hover:bg-amber-500/30"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-slate-400">
                ATS Profile Completeness ·{' '}
                <span className={validation.hasBlockingErrors ? 'text-red-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                  {validation.hasBlockingErrors
                    ? `${validation.errors.length} field format issue(s) to fix`
                    : `${validation.stats.validPersonalCount}/${validation.stats.totalCheckedPersonal} links & contact fields valid ✓`}
                </span>
              </span>
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      if (validation.hasBlockingErrors) {
                        setActiveTab('personal');
                        onToast?.(validation.errors[0], 'error');
                      } else if (syncStatus === 'error') {
                        handleSaveToDb();
                      }
                    }}
                    title={
                      validation.hasBlockingErrors
                        ? validation.errors.join(' | ')
                        : syncStatus === 'error'
                        ? 'Click to retry MySQL save'
                        : ''
                    }
                    className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${
                      syncStatus === 'saving'
                        ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                        : syncStatus === 'error'
                        ? 'bg-red-500/15 text-red-300 border-red-500/30 cursor-pointer hover:bg-red-500/25'
                        : syncStatus === 'saved'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400 border-white/10'
                    }`}
                  >
                    {syncStatus === 'saving'
                      ? 'Auto-saving...'
                      : syncStatus === 'error'
                      ? validation.hasBlockingErrors
                        ? `Fix: ${validation.errors[0]}`
                        : syncError
                        ? `Sync failed: ${syncError}`
                        : 'Sync failed — Click to retry'
                      : syncStatus === 'saved'
                      ? 'Real-Time Synced ✓'
                      : 'Real-Time Builder'}
                  </button>
                )}
                <span className="font-mono font-bold text-emerald-400">{completeness}%</span>
              </div>
            </div>
            <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${completeness}%` }}
              />
            </div>
          </div>
        </div>

        {/* Guided Tabs */}
        <div className="studio-panel rounded-2xl p-5">
          <div className="flex flex-wrap gap-1.5 mb-5 pb-3 border-b border-white/10">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                  activeTab === id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-900/70 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'personal' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {[
                ['fullName', 'Full Name', 'Syed Junaid Hussain'],
                ['email', 'Email Address', 'you@domain.com'],
                ['headline', 'Target Headline', 'Java Full Stack Developer | Spring Boot & React'],
                ['phone', 'Phone Number (with country code)', '+91 1234567890'],
                ['location', 'Location (City, Country)', 'Bengaluru, India'],
                ['linkedinUrl', 'LinkedIn Profile URL', 'https://linkedin.com/in/your-username'],
                ['githubUrl', 'GitHub Profile URL', 'https://github.com/your-username'],
                ['portfolioUrl', 'Portfolio / Website', 'https://yoursite.dev'],
                ['leetcodeUrl', 'LeetCode / Coding Profile', 'https://leetcode.com/u/your-username'],
              ].map(([key, label, ph]) => {
                const st = validation.fieldStates[key] || { status: 'neutral', message: '' };
                const borderCls =
                  st.status === 'error'
                    ? 'border-red-500/70'
                    : st.status === 'valid'
                    ? 'border-emerald-500/40'
                    : st.status === 'warn'
                    ? 'border-amber-500/40'
                    : 'border-white/10';
                return (
                  <div key={key} className={key === 'headline' ? 'sm:col-span-2' : ''}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-medium text-slate-300">{label}</label>
                      {st.status === 'valid' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      {st.status === 'error' && <AlertCircle className="w-3.5 h-3.5 text-red-400" />}
                      {st.status === 'warn' && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
                    </div>
                    <input
                      type="text"
                      value={profile.personalInfo?.[key] || ''}
                      placeholder={ph}
                      onChange={(e) => updateInfo(key, e.target.value)}
                      className={`w-full bg-slate-900 border ${borderCls} rounded-xl px-3 py-2 text-xs text-white`}
                    />
                    {st.message && (
                      <p
                        className={`text-[10px] mt-1 ${
                          st.status === 'error'
                            ? 'text-red-400 font-medium'
                            : st.status === 'valid'
                            ? 'text-emerald-400'
                            : 'text-amber-300'
                        }`}
                      >
                        {st.status === 'valid' ? `✓ ${st.message}` : st.message}
                      </p>
                    )}
                  </div>
                );
              })}
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Target Role</label>
                <input
                  type="text"
                  value={profile.targetRole || ''}
                  onChange={(e) => {
                    markEdited();
                    setProfile((p) => ({ ...p, targetRole: e.target.value }));
                  }}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Experience Level</label>
                <select
                  value={profile.experienceLevel || 'STUDENT_FRESHER'}
                  onChange={(e) => {
                    markEdited();
                    setProfile((p) => ({ ...p, experienceLevel: e.target.value }));
                  }}
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option value="STUDENT_FRESHER">Student / Fresher</option>
                  <option value="EARLY_CAREER_1_3_YRS">Early Career (1–3 Years)</option>
                  <option value="SENIOR_3_PLUS_YRS">Senior Professional (3+ Years)</option>
                </select>
              </div>
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="block text-xs font-medium text-slate-300">
                  Executive / Career Summary (3–4 high-impact lines)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCoWriterMode('summary');
                      setCoWriterOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-indigo-600/80 to-violet-600/80 hover:from-indigo-500 hover:to-violet-500 text-white text-[11px] font-semibold shadow"
                  >
                    <Sparkles className="w-3 h-3 text-amber-300" /> AI Co-Writer (3 Options)
                  </button>
                  <span
                    className={`text-[11px] font-medium ${
                      validation.summaryState.status === 'valid' ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {validation.summaryState.status === 'valid' ? `✓ ${validation.summaryState.message}` : validation.summaryState.message}
                  </span>
                </div>
              </div>
              <textarea
                rows={5}
                value={profile.summaryText || ''}
                onChange={(e) => {
                  markEdited();
                  setProfile((p) => ({ ...p, summaryText: e.target.value }));
                }}
                className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-white leading-relaxed"
              />
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Categorized technical & coursework matrix</span>
                <button
                  type="button"
                  onClick={() => {
                    setCoWriterMode('skills');
                    setCoWriterOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/80 hover:bg-indigo-500 text-white text-[11px] font-semibold"
                >
                  <Sparkles className="w-3 h-3 text-amber-300" /> AI Skill & Coursework Suggester
                </button>
              </div>
              {(profile.technicalSkills || []).map((grp, idx) => (
                <div key={idx} className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={grp.category}
                      onChange={(e) => {
                        const next = [...profile.technicalSkills];
                        next[idx] = { ...grp, category: e.target.value };
                        setProfile((p) => ({ ...p, technicalSkills: next }));
                      }}
                      placeholder="Category (e.g. Backend)"
                      className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProfile((p) => ({
                          ...p,
                          technicalSkills: p.technicalSkills.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-red-400 hover:text-red-300 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={(grp.skills || []).join(', ')}
                    onChange={(e) => {
                      const next = [...profile.technicalSkills];
                      next[idx] = {
                        ...grp,
                        skills: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      };
                      setProfile((p) => ({ ...p, technicalSkills: next }));
                    }}
                    placeholder="Comma-separated skills: Java, Spring Boot, MySQL"
                    className="w-full bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setProfile((p) => ({
                    ...p,
                    technicalSkills: [...(p.technicalSkills || []), { category: 'New Category', skills: [] }],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Skill Category
              </button>
            </div>
          )}

          {activeTab === 'experience' && (
            <div className="space-y-3">
              {(profile.experience || []).map((exp, idx) => (
                <div key={idx} className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-2.5">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      placeholder="Role Title"
                      value={exp.title || ''}
                      onChange={(e) => {
                        const next = [...profile.experience];
                        next[idx] = { ...exp, title: e.target.value };
                        setProfile((p) => ({ ...p, experience: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Company"
                      value={exp.company || ''}
                      onChange={(e) => {
                        const next = [...profile.experience];
                        next[idx] = { ...exp, company: e.target.value };
                        setProfile((p) => ({ ...p, experience: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Start Date"
                      value={exp.startDate || ''}
                      onChange={(e) => {
                        const next = [...profile.experience];
                        next[idx] = { ...exp, startDate: e.target.value };
                        setProfile((p) => ({ ...p, experience: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="End Date (or Present)"
                      value={exp.endDate || ''}
                      onChange={(e) => {
                        const next = [...profile.experience];
                        next[idx] = { ...exp, endDate: e.target.value };
                        setProfile((p) => ({ ...p, experience: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>

                  {/* Per-bullet editor with AI STAR Enhancer */}
                  <div className="space-y-1.5">
                    {(exp.bullets || []).map((b, bi) => (
                      <div key={bi} className="flex items-start gap-1.5">
                        <input
                          value={b}
                          onChange={(e) => {
                            const next = [...profile.experience];
                            const bullets = [...(next[idx].bullets || [])];
                            bullets[bi] = e.target.value;
                            next[idx] = { ...next[idx], bullets };
                            setProfile((p) => ({ ...p, experience: next }));
                          }}
                          className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            openBulletEnhancer(
                              'exp',
                              idx,
                              bi,
                              b,
                              (profile.technicalSkills || []).flatMap((g) => g.skills || []).slice(0, 3).join(', ')
                            )
                          }
                          className="px-2 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                          title="Rewrite with STAR metrics"
                        >
                          <Wand2 className="w-3 h-3" /> STAR
                        </button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...profile.experience];
                          next[idx] = { ...exp, bullets: [...(exp.bullets || []), ''] };
                          setProfile((p) => ({ ...p, experience: next }));
                        }}
                        className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold"
                      >
                        + Add Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoWriterTarget({ kind: 'exp', idx });
                          setCoWriterMode('notes');
                          setCoWriterOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-[10.5px] font-semibold"
                      >
                        <Sparkles className="w-3 h-3 text-amber-300" /> AI Expand Rough Notes
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({ ...p, experience: p.experience.filter((_, i) => i !== idx) }))
                    }
                    className="text-[11px] text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Remove Experience
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setProfile((p) => ({
                    ...p,
                    experience: [
                      ...(p.experience || []),
                      { title: '', company: '', location: '', startDate: '', endDate: '', current: false, bullets: [''] },
                    ],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="space-y-3">
              {(profile.projects || []).map((proj, idx) => (
                <div key={idx} className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-2.5">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      placeholder="Project Name"
                      value={proj.name || ''}
                      onChange={(e) => {
                        const next = [...profile.projects];
                        next[idx] = { ...proj, name: e.target.value };
                        setProfile((p) => ({ ...p, projects: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Tech Stack (e.g. React, Spring Boot, MySQL)"
                      value={proj.roleOrTechStack || ''}
                      onChange={(e) => {
                        const next = [...profile.projects];
                        next[idx] = { ...proj, roleOrTechStack: e.target.value };
                        setProfile((p) => ({ ...p, projects: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Project Date / Duration (Optional, e.g. Jan 2026 - Apr 2026)"
                      value={proj.duration || ''}
                      onChange={(e) => {
                        const next = [...profile.projects];
                        next[idx] = { ...proj, duration: e.target.value };
                        setProfile((p) => ({ ...p, projects: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Project Link / GitHub URL (Optional)"
                      value={proj.link || ''}
                      onChange={(e) => {
                        const next = [...profile.projects];
                        next[idx] = { ...proj, link: e.target.value };
                        setProfile((p) => ({ ...p, projects: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    {(proj.bullets || []).map((b, bi) => (
                      <div key={bi} className="flex items-start gap-1.5">
                        <input
                          value={b}
                          onChange={(e) => {
                            const next = [...profile.projects];
                            const bullets = [...(next[idx].bullets || [])];
                            bullets[bi] = e.target.value;
                            next[idx] = { ...next[idx], bullets };
                            setProfile((p) => ({ ...p, projects: next }));
                          }}
                          className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => openBulletEnhancer('proj', idx, bi, b, proj.roleOrTechStack)}
                          className="px-2 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                        >
                          <Wand2 className="w-3 h-3" /> STAR
                        </button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...profile.projects];
                          next[idx] = { ...proj, bullets: [...(proj.bullets || []), ''] };
                          setProfile((p) => ({ ...p, projects: next }));
                        }}
                        className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold"
                      >
                        + Add Bullet
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCoWriterTarget({ kind: 'proj', idx });
                          setCoWriterMode('notes');
                          setCoWriterOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-[10.5px] font-semibold"
                      >
                        <Sparkles className="w-3 h-3 text-amber-300" /> AI Co-Writer (Expand Notes)
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({ ...p, projects: p.projects.filter((_, i) => i !== idx) }))
                    }
                    className="text-[11px] text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Remove Project
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setProfile((p) => ({
                    ...p,
                    projects: [...(p.projects || []), { name: '', roleOrTechStack: '', link: '', duration: '', bullets: [''] }],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>
          )}

          {activeTab === 'education' && (
            <div className="space-y-3">
              {(profile.education || []).map((ed, idx) => (
                <div key={idx} className="rounded-xl bg-slate-900/70 border border-white/10 p-3 space-y-2">
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      placeholder="Institution"
                      value={ed.institution || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, institution: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Degree (e.g. B.Tech)"
                      value={ed.degree || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, degree: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Field of Study"
                      value={ed.fieldOfStudy || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, fieldOfStudy: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="GPA / Percentage (Optional)"
                      value={ed.gpaOrScore || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, gpaOrScore: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Start Year (Optional, e.g. 2022)"
                      value={ed.startDate || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, startDate: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="End / Grad Year (Optional, e.g. 2026)"
                      value={ed.endDate || ''}
                      onChange={(e) => {
                        const next = [...profile.education];
                        next[idx] = { ...ed, endDate: e.target.value };
                        setProfile((p) => ({ ...p, education: next }));
                      }}
                      className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProfile((p) => ({ ...p, education: p.education.filter((_, i) => i !== idx) }))
                    }
                    className="text-[11px] text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Remove Education
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setProfile((p) => ({
                    ...p,
                    education: [...(p.education || []), { institution: '', degree: '', fieldOfStudy: '', startDate: '', endDate: '', gpaOrScore: '' }],
                  }))
                }
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>
          )}

          {activeTab === 'certs' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-bold text-white mb-2">Certifications</div>
                {(profile.certifications || []).map((c, idx) => (
                  <div key={idx} className="grid sm:grid-cols-[1fr_1fr_110px_auto] gap-2 mb-2 items-center">
                    <input
                      placeholder="Certification Name"
                      value={c.name || ''}
                      onChange={(e) => {
                        const next = [...profile.certifications];
                        next[idx] = { ...c, name: e.target.value };
                        setProfile((p) => ({ ...p, certifications: next }));
                      }}
                      className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Issuer"
                      value={c.issuer || ''}
                      onChange={(e) => {
                        const next = [...profile.certifications];
                        next[idx] = { ...c, issuer: e.target.value };
                        setProfile((p) => ({ ...p, certifications: next }));
                      }}
                      className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      placeholder="Year"
                      value={c.date || ''}
                      onChange={(e) => {
                        const next = [...profile.certifications];
                        next[idx] = { ...c, date: e.target.value };
                        setProfile((p) => ({ ...p, certifications: next }));
                      }}
                      className="bg-slate-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProfile((p) => ({
                          ...p,
                          certifications: p.certifications.filter((_, i) => i !== idx),
                        }))
                      }
                      aria-label="Delete certification"
                      title="Delete certification"
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition justify-self-start sm:justify-self-auto"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setProfile((p) => ({
                      ...p,
                      certifications: [...(p.certifications || []), { name: '', issuer: '', date: '' }],
                    }))
                  }
                  className="px-3 py-1 rounded-lg bg-slate-800 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Certification
                </button>
              </div>

              <div>
                <div className="text-xs font-bold text-white mb-2">Achievements (one per line)</div>
                <textarea
                  rows={3}
                  value={(profile.achievements || []).join('\n')}
                  onChange={(e) =>
                    setProfile((p) => ({ ...p, achievements: e.target.value.split('\n').filter((l) => l.trim() !== '') }))
                  }
                  className="w-full bg-slate-900 border border-white/10 rounded-xl p-2.5 text-xs text-slate-200"
                />
              </div>

              <div>
                <div className="text-xs font-bold text-white mb-1.5">Languages (comma-separated)</div>
                <input
                  type="text"
                  placeholder="English (Fluent), Hindi (Native), German (B1)"
                  value={(profile.languages || []).join(', ')}
                  onChange={(e) =>
                    setProfile((p) => ({
                      ...p,
                      languages: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    }))
                  }
                  className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
          )}

          {activeTab === 'order' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-400 mb-3">
                Drag-and-drop (or use arrows) to reorder sections, and customize section titles — updates Live Paper Canvas & all exports immediately.
              </p>
              {sectionOrderList.map((sec, idx) => (
                <div
                  key={sec}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIdx === null || dragIdx === idx) return;
                    const curr = [...sectionOrderList];
                    const [moved] = curr.splice(dragIdx, 1);
                    curr.splice(idx, 0, moved);
                    setProfile((p) => ({ ...p, sectionOrder: curr }));
                    setDragIdx(null);
                  }}
                  className={`flex items-center justify-between gap-2 bg-slate-900/80 border rounded-xl px-3 py-2 cursor-grab active:cursor-grabbing ${
                    dragIdx === idx ? 'border-indigo-400 bg-indigo-950/30' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <GripVertical className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="font-mono text-[10px] text-indigo-300 w-28 shrink-0">{sec.replace('_', ' ')}</span>
                    <input
                      type="text"
                      placeholder="Custom Section Title..."
                      value={paperConfig?.customSectionTitles?.[sec] || ''}
                      onChange={(e) =>
                        onPaperConfigChange?.((prev) => ({
                          ...(prev || {}),
                          customSectionTitles: {
                            ...((prev && prev.customSectionTitles) || {}),
                            [sec]: e.target.value,
                          },
                        }))
                      }
                      className="flex-1 bg-slate-950 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sectionOrderList.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 text-slate-300"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI XYZ Bullet Rewriter + Tone Pills + Word-Level DiffViewer */}
        <AnimatePresence>
          {enhancerTarget && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="studio-panel rounded-2xl p-4 border-indigo-500/40 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-indigo-300 inline-flex items-center gap-1.5">
                  <Wand2 className="w-4 h-4" /> Anti-Hallucination XYZ Bullet Rewriter & Diff Transparency
                </div>
                <button onClick={() => setEnhancerTarget(null)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Inline Tone Pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'WRITE_FOR_ME', label: '✨ Write for Me' },
                  { id: 'MAKE_STRONGER', label: '📈 Make Stronger' },
                  { id: 'SHORTEN', label: '✂️ Shorten' },
                  { id: 'TAILOR_TO_JD', label: '🎯 Tailor to JD' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    disabled={rewriting}
                    onClick={() =>
                      openBulletEnhancer(
                        enhancerTarget.kind,
                        enhancerTarget.itemIdx,
                        enhancerTarget.bulletIdx,
                        enhancerTarget.text,
                        enhancerTarget.techContext,
                        pill.id
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      bulletTone === pill.id
                        ? 'bg-indigo-600 text-white border-indigo-400'
                        : 'bg-slate-900 text-slate-300 border-white/10 hover:text-white'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {rewriting ? (
                <div className="flex items-center gap-2 text-xs text-slate-300 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" /> Crafting Google XYZ variants ([Insert Metric] safe)...
                </div>
              ) : rewriteData ? (
                <div className="space-y-2.5">
                  {rewriteData.detectedIssues?.length > 0 && (
                    <div className="text-[11px] bg-amber-500/10 border border-amber-500/25 rounded-lg p-2.5 text-amber-200 space-y-0.5">
                      <div className="font-bold">Original Bullet Score: {rewriteData.originalScore}/100</div>
                      {rewriteData.detectedIssues.map((iss, i) => (
                        <div key={i}>• {iss}</div>
                      ))}
                    </div>
                  )}

                  {/* Variant selector tabs */}
                  <div className="flex flex-wrap gap-1.5">
                    {(rewriteData.variants || []).map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedDiffIdx(i)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          selectedDiffIdx === i
                            ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        {v.style}
                      </button>
                    ))}
                  </div>

                  {rewriteData.variants?.[selectedDiffIdx] && (
                    <DiffViewer
                      originalText={enhancerTarget.text}
                      suggestedText={rewriteData.variants[selectedDiffIdx].rewritten}
                      rationale={rewriteData.variants[selectedDiffIdx].rationale}
                      onAccept={(editedText) => applyBulletVariant(editedText)}
                      onReject={() => setEnhancerTarget(null)}
                    />
                  )}
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Live Paper Preview */}
      <div className="xl:col-span-6 xl:sticky xl:top-20 h-[calc(100vh-7rem)]">
        <LivePaperCanvas
          content={liveContent}
          template={selectedTemplate}
          onToast={onToast}
          paperConfig={paperConfig}
          onPaperConfigChange={onPaperConfigChange}
          user={user}
          onOpenInterviewPrep={onOpenInterviewPrep}
        />
      </div>

      <AiCoWriterModal
        open={coWriterOpen}
        mode={coWriterMode}
        onClose={() => setCoWriterOpen(false)}
        profile={profile}
        onApplySummary={(text) => {
          recordSnapshot('Before AI Summary Apply', profile);
          setProfile((p) => ({ ...p, summaryText: text }));
          onToast?.('Applied AI Summary variation!', 'success');
        }}
        onApplyBullets={handleCoWriterInsertBullets}
        onAddSkill={handleCoWriterAddSkill}
        onToast={onToast}
      />

      {/* Save to Resume Storage Modal */}
      <AnimatePresence>
        {storageModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setStorageModalOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B1221] p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BookmarkPlus className="w-4 h-4 text-emerald-400" />
                  {editingStoredResume ? 'Update Resume in Storage' : 'Save Resume to Storage'}
                </h3>
                <button
                  type="button"
                  onClick={() => setStorageModalOpen(false)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Resume Name
                  </label>
                  <input
                    value={storageTitle}
                    onChange={(e) => setStorageTitle(e.target.value)}
                    placeholder="e.g., Java Full Stack — Product MNC"
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Resume Type / Category
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {RESUME_TYPES.map((typeOption) => (
                      <button
                        key={typeOption}
                        type="button"
                        onClick={() => setStorageType(typeOption)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          storageType === typeOption
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {typeOption}
                      </button>
                    ))}
                  </div>
                  <input
                    value={storageType}
                    onChange={(e) => setStorageType(e.target.value)}
                    placeholder="Or enter custom resume type..."
                    className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                {editingStoredResume && (
                  <button
                    type="button"
                    onClick={() => handleSaveToStorage(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200"
                  >
                    Save as New Copy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveToStorage(false)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white inline-flex items-center gap-1.5"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  {editingStoredResume ? 'Update Existing' : 'Save to Storage'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
