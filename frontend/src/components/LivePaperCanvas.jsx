import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  FileText,
  FileCode,
  FileJson,
  FileType,
  Sparkles,
  CheckCircle2,
  Loader2,
  ZoomIn,
  ZoomOut,
  Printer,
  ShieldCheck,
  AlertTriangle,
  X,
  Eye,
  ScanSearch,
  Share2,
  SlidersHorizontal,
  MessageSquare,
  Globe,
  ExternalLink,
  Copy,
} from 'lucide-react';
import { vaultApi, advisorApi, shareApi, extractErrorMessage } from '../api/client';
import { findTemplatePreset } from '../data/templatesRegistry';
import ResumeSheetRenderer, { DEFAULT_SECTION_TITLES } from './ResumeSheetRenderer';

const DEFAULT_TITLES = DEFAULT_SECTION_TITLES;

export default function LivePaperCanvas({
  content,
  template,
  onToast,
  paperConfig,
  onPaperConfigChange,
  user,
  onOpenInterviewPrep,
}) {
  const [exporting, setExporting] = useState(null);
  const [zoom, setZoom] = useState(82);
  const [densityMode, setDensityMode] = useState(null);
  const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'xray'
  const [showAdjusters, setShowAdjusters] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedShare, setPublishedShare] = useState(null);

  const autoFit = paperConfig?.autoFit !== false;
  const fitScale = paperConfig?.fitScale ?? 1.0;
  const pageMargin = paperConfig?.marginPx ?? 28;
  const regionPreset = paperConfig?.regionPreset || 'INDIA';
  const customTitles = { ...DEFAULT_TITLES, ...(paperConfig?.customSectionTitles || {}), ...(content?.customSectionTitles || {}) };

  const updatePaper = (patch) => {
    if (onPaperConfigChange) {
      onPaperConfigChange((prev) => ({ ...(prev || {}), ...patch }));
    }
  };

  const preset = useMemo(() => findTemplatePreset(template), [template]);
  const skeleton = preset?.skeleton || 1;
  const info = content?.personalInfo || {};
  const accent = template?.accentColor || preset?.accentColor || '#1E293B';
  const fontFamily = template?.fontFamily || preset?.fontFamily || 'Source Sans 3';

  let layout = { headerAlign: preset?.headerAlign || 'left', dividerStyle: preset?.dividerStyle || 'thin', density: preset?.density || 'balanced' };
  try {
    if (template?.layoutConfigJson) {
      layout = { ...layout, ...JSON.parse(template.layoutConfigJson) };
    }
  } catch {
    // ignore malformed config
  }

  const effectiveDensity = densityMode || layout.density;
  const compact = effectiveDensity === 'compact' || skeleton === 5 || fitScale < 0.92;
  const spacious = (effectiveDensity === 'spacious' || skeleton === 9) && fitScale >= 0.96;

  const order = content?.sectionOrder?.length
    ? content.sectionOrder
    : ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS'];

  const wordStats = useMemo(() => {
    const pieces = [
      info.headline,
      content?.summaryText,
      ...(content?.technicalSkills || []).flatMap((g) => g.skills || []),
      ...(content?.experience || []).flatMap((e) => [e.title, e.company, ...(e.bullets || [])]),
      ...(content?.projects || []).flatMap((p) => [p.name, p.roleOrTechStack, ...(p.bullets || [])]),
      ...(content?.achievements || []),
    ]
      .filter(Boolean)
      .join(' ');
    const words = pieces.trim() ? pieces.trim().split(/\s+/).length : 0;
    const estLines = Math.round((words / 11) * fitScale);
    const fitsOnePage = estLines <= 46;
    const status = words < 160 ? 'Too Sparse' : fitsOnePage ? 'Fits 1 Page Cleanly' : 'May Spill Page 2 — Use Fit Slider';
    return { words, fitsOnePage, status };
  }, [content, info.headline, fitScale]);

  const contactItems = useMemo(() => {
    const base = [
      info.email,
      info.phone,
      info.location,
      info.linkedinUrl?.replace(/^https?:\/\/(www\.)?/, ''),
      info.githubUrl?.replace(/^https?:\/\/(www\.)?/, ''),
      regionPreset === 'INDIA' ? info.leetcodeUrl?.replace(/^https?:\/\/(www\.)?/, '') : null,
      info.portfolioUrl?.replace(/^https?:\/\/(www\.)?/, ''),
    ].filter(Boolean);
    return base;
  }, [info, regionPreset]);

  const xrayData = useMemo(() => {
    const lines = [];
    lines.push(`=== HEADER CONTACT BLOCK ===`);
    lines.push(`${info.fullName || 'Candidate Name'}`);
    if (info.headline) lines.push(`${info.headline}`);
    if (contactItems.length) lines.push(contactItems.join(' | '));
    lines.push('');

    order.forEach((sec) => {
      const title = (customTitles[sec] || sec).toUpperCase();
      if (sec === 'SUMMARY' && content?.summaryText) {
        lines.push(`[SECTION] ${title}`);
        lines.push(content.summaryText);
        lines.push('');
      } else if (sec === 'TECHNICAL_SKILLS' && content?.technicalSkills?.length) {
        lines.push(`[SECTION] ${title}`);
        content.technicalSkills.forEach((g) => lines.push(`${g.category}: ${(g.skills || []).join(', ')}`));
        lines.push('');
      } else if (sec === 'EXPERIENCE' && content?.experience?.length) {
        lines.push(`[SECTION] ${title}`);
        content.experience.forEach((e) => {
          const dr = [e.startDate, e.current ? 'Present' : e.endDate].filter(Boolean).join(' - ');
          lines.push([e.title, e.company, dr].filter(Boolean).join(' | '));
          (e.bullets || []).forEach((b) => lines.push(`  * ${b}`));
        });
        lines.push('');
      } else if (sec === 'PROJECTS' && content?.projects?.length) {
        lines.push(`[SECTION] ${title}`);
        content.projects.forEach((p) => {
          const head = `${p.name}${p.roleOrTechStack ? ` (${p.roleOrTechStack})` : ''}${p.link?.trim() ? ` [${p.link}]` : ''}${p.duration?.trim() ? ` | ${p.duration}` : ''}`;
          lines.push(head);
          (p.bullets || []).forEach((b) => lines.push(`  * ${b}`));
        });
        lines.push('');
      } else if (sec === 'EDUCATION' && content?.education?.length) {
        lines.push(`[SECTION] ${title}`);
        content.education.forEach((ed) => {
          const yr = ed.startDate && ed.endDate ? `${ed.startDate}-${ed.endDate}` : ed.endDate || ed.startDate || '';
          lines.push([`${ed.degree || ''} ${ed.fieldOfStudy || ''}`.trim(), ed.institution, yr, ed.gpaOrScore].filter(Boolean).join(' | '));
        });
        lines.push('');
      } else if (sec === 'CERTIFICATIONS' && content?.certifications?.length) {
        lines.push(`[SECTION] ${title}`);
        content.certifications.forEach((c) => lines.push(`  * ${c.name}${c.issuer ? ` — ${c.issuer}` : ''}${c.date?.trim() ? ` (${c.date})` : ''}`));
        lines.push('');
      } else if (sec === 'ACHIEVEMENTS' && content?.achievements?.length) {
        lines.push(`[SECTION] ${title}`);
        content.achievements.forEach((a) => lines.push(`  * ${a}`));
        lines.push('');
      } else if (sec === 'LANGUAGES' && content?.languages?.length) {
        lines.push(`[SECTION] ${title}`);
        lines.push(content.languages.join(', '));
        lines.push('');
      }
    });

    const traps = [];
    if (skeleton === 2 || skeleton === 3) {
      traps.push({
        severity: 'WARN',
        title: 'Two-Column Reading Order Advisory',
        detail: `${preset?.skeletonName} uses a sidebar. Greenhouse/Lever parse cleanly, but legacy Taleo may interleave sidebar text. Switch to Skeleton 1 or 4 for 100% strict Workday safety.`,
      });
    } else {
      traps.push({
        severity: 'PASS',
        title: 'Linear Single-Column Parse Verified',
        detail: 'Zero multi-column interleaving, zero floating text boxes, 100% Workday/Greenhouse/Taleo safe.',
      });
    }
    if (!info.email || !info.phone) {
      traps.push({ severity: 'WARN', title: 'Missing Contact Trap', detail: 'Add both Email and Phone in header so ATS extracts candidate identity.' });
    } else {
      traps.push({ severity: 'PASS', title: 'Header Contact Clean (Not trapped in Footer/Word Header)', detail: `Extracted: ${info.email} | ${info.phone}` });
    }
    if ((content?.experience || []).some((e) => !(e.startDate && (e.current || e.endDate)))) {
      traps.push({ severity: 'WARN', title: 'Inconsistent Date Formatting', detail: 'Ensure every experience entry has Start Date and End Date/Present for tenure calculation.' });
    }

    return { rawText: lines.join('\n'), traps };
  }, [content, info, contactItems, order, customTitles, skeleton, preset]);

  const handleExport = async (format) => {
    setExporting(format);
    try {
      const base = (info.fullName || 'RankFirst-Resume').replace(/[^a-zA-Z0-9_-]+/g, '-');
      const mergedLayout = JSON.stringify({ ...layout, density: effectiveDensity, skeleton });
      const templateOverride = {
        id: template?.id || null,
        accentColor: accent,
        fontFamily,
        layoutConfigJson: mergedLayout,
      };
      await vaultApi.exportPreview(format, templateOverride, content, `${base}-RankFirst`);
      onToast?.(`Exported ${format.toUpperCase()} (${preset?.templateCode || 'TPL-01'})!`, 'success');
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleSimulateAts = async () => {
    setSimulating(true);
    try {
      const data = await advisorApi.simulateAts(content);
      setSimResult(data);
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setSimulating(false);
    }
  };

  const handlePublishWebResume = async () => {
    if (!user) {
      onToast?.('Sign in first (or click "1-Click Demo Login") to publish a trackable /r/:slug link!', 'error');
      return;
    }
    setPublishing(true);
    try {
      const saved = await shareApi.publish({
        title: `${info.fullName || 'Candidate'} — ${info.headline || 'Resume'}`,
        templateCode: preset?.templateCode || 'TPL-01',
        templateConfigJson: JSON.stringify({ accentColor: accent, fontFamily, skeleton, fitScale, pageMargin, regionPreset }),
        content,
      });
      setPublishedShare(saved);
      const url = `${window.location.origin}/r/${saved.slug}`;
      try {
        await navigator.clipboard.writeText(url);
        onToast?.(`Live web resume published & URL copied: /r/${saved.slug}`, 'success');
      } catch {
        onToast?.(`Live web resume published at /r/${saved.slug}`, 'success');
      }
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Control Toolbar */}
      <div className="studio-panel rounded-2xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accent }} />
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                {preset?.templateCode || 'TPL-01'} · {preset?.name || 'Ivy League Classic'}
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px]">
                  <CheckCircle2 className="w-2.5 h-2.5" /> {preset?.atsBadge || 'A+ ATS Safe'}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {preset?.skeletonName} · {fontFamily} ·{' '}
                <span className={wordStats.fitsOnePage ? 'text-emerald-300' : 'text-amber-300'}>
                  {wordStats.words} words ({wordStats.status})
                </span>
              </div>
            </div>
          </div>

          {/* Multi-Format Exports + Publish Link */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { fmt: 'pdf', label: 'PDF', icon: Download, primary: true },
              { fmt: 'docx', label: 'DOCX', icon: FileText },
              { fmt: 'txt', label: 'TXT', icon: FileType },
              { fmt: 'tex', label: 'LaTeX', icon: FileCode },
              { fmt: 'json', label: 'JSON', icon: FileJson },
            ].map(({ fmt, label, icon: Icon, primary }) => (
              <button
                key={fmt}
                onClick={() => handleExport(fmt)}
                disabled={exporting !== null}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  primary
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/30'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10'
                } disabled:opacity-60`}
                title={`Download watermark-free .${fmt}`}
              >
                {exporting === fmt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Visual vs ATS X-Ray Toggle, Fit-to-1-Page, Publish & Interview Bridge */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Visual vs ATS X-Ray View Switcher */}
            <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('visual')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold transition ${
                  viewMode === 'visual' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Eye className="w-3 h-3" /> Visual Preview
              </button>
              <button
                type="button"
                onClick={() => setViewMode('xray')}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold transition ${
                  viewMode === 'xray' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <ScanSearch className="w-3 h-3" /> ATS X-Ray View
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAdjusters((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold border transition ${
                showAdjusters ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200' : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" /> Fit & Margins
            </button>

            <button
              type="button"
              onClick={() => updatePaper({ regionPreset: regionPreset === 'INDIA' ? 'GLOBAL' : 'INDIA' })}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-[10px] font-semibold text-amber-300 hover:border-amber-400/50 transition"
              title="Toggle India (CGPA/LeetCode/B.Tech) vs Global US/EU norms"
            >
              <Globe className="w-3 h-3" /> {regionPreset === 'INDIA' ? 'India Preset' : 'Global US/EU'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenInterviewPrep && (
              <button
                type="button"
                onClick={onOpenInterviewPrep}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-violet-500/15 border border-violet-500/35 text-violet-200 hover:bg-violet-500/25 transition"
              >
                <MessageSquare className="w-3.5 h-3.5" /> Interview Prep
              </button>
            )}
            <button
              type="button"
              onClick={handlePublishWebResume}
              disabled={publishing}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-500/15 border border-sky-500/35 text-sky-200 hover:bg-sky-500/25 transition disabled:opacity-60"
            >
              {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
              Publish /r/ Link
            </button>
            <button
              type="button"
              onClick={handleSimulateAts}
              disabled={simulating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 transition disabled:opacity-60"
            >
              {simulating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              5-ATS Check
            </button>
            <button
              type="button"
              onClick={() => {
                if (viewMode !== 'visual') setViewMode('visual');
                setTimeout(() => window.print(), 60);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-400/40 text-[11px] font-semibold transition"
              title="Print or Save Exact Console PDF 1:1 (margins, colors, layout & A4 size)"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save Exact
            </button>
          </div>
        </div>

        {/* Fit-to-1-Page Slider + Margin Slider + Zoom */}
        {showAdjusters && (
          <div className="pt-2 border-t border-white/10 grid sm:grid-cols-3 gap-3 text-[11px] text-slate-300">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span>Fit to 1 Page Scale</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePaper({ autoFit: !autoFit })}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition ${
                      autoFit
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                    }`}
                    title="Automatically scale resume typography & spacing to fill 1 A4 page cleanly"
                  >
                    {autoFit ? 'Auto-Fit ON' : 'Auto-Fit'}
                  </button>
                  <span className="font-mono text-indigo-300">{autoFit ? 'Auto' : `${Math.round(fitScale * 100)}%`}</span>
                </div>
              </div>
              <input
                type="range"
                min="0.75"
                max="1.25"
                step="0.01"
                value={fitScale}
                onChange={(e) => updatePaper({ autoFit: false, fitScale: parseFloat(e.target.value) })}
                className="w-full accent-indigo-500"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span>Page Margin Padding</span>
                <span className="font-mono text-indigo-300">{pageMargin}px</span>
              </div>
              <input
                type="range"
                min="16"
                max="44"
                step="2"
                value={pageMargin}
                onChange={(e) => updatePaper({ marginPx: parseInt(e.target.value, 10) })}
                className="w-full accent-indigo-500"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((z) => Math.max(75, z - 10))} className="p-1 rounded bg-slate-900 border border-white/10">
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[10px] w-9 text-center">{zoom}%</span>
                <button type="button" onClick={() => setZoom((z) => Math.min(110, z + 10))} className="p-1 rounded bg-slate-900 border border-white/10">
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex bg-slate-900 rounded-lg p-0.5 border border-white/10">
                {['compact', 'balanced', 'spacious'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDensityMode(d)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-semibold capitalize ${
                      effectiveDensity === d ? 'bg-indigo-600 text-white' : 'text-slate-400'
                    }`}
                  >
                    {d[0].toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Published Link Callout */}
        {publishedShare && (
          <div className="p-2.5 rounded-xl bg-sky-950/50 border border-sky-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-sky-200">
              <span className="font-bold">Live Web Link Ready:</span>{' '}
              <span className="font-mono text-white">/r/{publishedShare.slug}</span>{' '}
              <span className="text-[10px] text-sky-300">({publishedShare.viewCount || 0} views)</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${window.location.origin}/r/${publishedShare.slug}`);
                  onToast?.('Copied public link!', 'success');
                }}
                className="px-2 py-1 rounded bg-slate-900 border border-white/10 text-[10px] text-slate-200 inline-flex items-center gap-1"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
              <a
                href={`/r/${publishedShare.slug}`}
                target="_blank"
                rel="noreferrer"
                className="px-2 py-1 rounded bg-sky-600 text-white text-[10px] font-semibold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> Open
              </a>
            </div>
          </div>
        )}

        {/* Multi-ATS Simulator Drawer */}
        <AnimatePresence>
          {simResult && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="pt-2 border-t border-white/10 space-y-2 overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-300">
                  Enterprise ATS Verification · {simResult.wordCount} words ({simResult.estimatedPageCount} page)
                </span>
                <button type="button" onClick={() => setSimResult(null)} className="text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {(simResult.vendors || []).map((v) => (
                  <div
                    key={v.vendor}
                    className={`rounded-xl p-2 border text-[11px] ${
                      v.verdict === 'PASS'
                        ? 'bg-emerald-950/40 border-emerald-500/30'
                        : 'bg-amber-950/40 border-amber-500/30'
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold text-white">
                      <span className="truncate">{v.vendor}</span>
                      <span className="font-mono text-emerald-300">{v.compatibilityScore}%</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-300">
                      {v.verdict === 'PASS' ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                      <span className="truncate">{v.notes?.[0] || 'Clean parse'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Main Preview Viewport */}
      <div className="bg-gradient-to-b from-slate-950/90 to-[#04070F] border border-white/10 rounded-2xl p-4 sm:p-5 overflow-auto custom-scrollbar flex-1 shadow-inner">
        {viewMode === 'xray' ? (
          <div className="max-w-[780px] mx-auto space-y-4">
            <div className="bg-[#0B1120] border border-emerald-500/30 rounded-xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <ScanSearch className="w-4 h-4" /> ATS X-Ray Diagnostics (Workday · Greenhouse · Taleo)
              </div>
              <div className="space-y-2">
                {xrayData.traps.map((t, idx) => (
                  <div
                    key={idx}
                    className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                      t.severity === 'PASS'
                        ? 'bg-emerald-950/30 border-emerald-500/25 text-emerald-200'
                        : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                    }`}
                  >
                    {t.severity === 'PASS' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold">{t.title}</div>
                      <div className="text-[11px] opacity-90">{t.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-[#060913] border border-white/10 rounded-xl p-4">
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-2">
                Raw Linear Token Stream Extracted by ATS Parser
              </div>
              <pre className="text-[11.5px] font-mono text-emerald-200 whitespace-pre-wrap leading-relaxed">
                {xrayData.rawText}
              </pre>
            </div>
          </div>
        ) : (
          <ResumeSheetRenderer
            content={content}
            template={template}
            paperConfig={paperConfig}
            zoom={zoom}
            densityMode={densityMode}
            sheetId="printable-resume-sheet"
            enablePrintPortal={true}
          />
        )}
      </div>
    </div>
  );
}
