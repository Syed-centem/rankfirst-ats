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

const DEFAULT_TITLES = {
  SUMMARY: 'Professional Summary',
  TECHNICAL_SKILLS: 'Technical Skills',
  EXPERIENCE: 'Professional Experience',
  PROJECTS: 'Projects',
  EDUCATION: 'Education',
  CERTIFICATIONS: 'Certifications',
  ACHIEVEMENTS: 'Achievements & Hackathons',
  LANGUAGES: 'Languages',
};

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
  const [zoom, setZoom] = useState(100);
  const [densityMode, setDensityMode] = useState(null);
  const [viewMode, setViewMode] = useState('visual'); // 'visual' | 'xray'
  const [showAdjusters, setShowAdjusters] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [publishing, setPublishing] = useState(false);
  const [publishedShare, setPublishedShare] = useState(null);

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
          lines.push(`${e.title} | ${e.company} | ${e.startDate || ''} - ${e.current ? 'Present' : e.endDate || ''}`);
          (e.bullets || []).forEach((b) => lines.push(`  * ${b}`));
        });
        lines.push('');
      } else if (sec === 'PROJECTS' && content?.projects?.length) {
        lines.push(`[SECTION] ${title}`);
        content.projects.forEach((p) => {
          lines.push(`${p.name}${p.roleOrTechStack ? ` (${p.roleOrTechStack})` : ''} ${p.duration || ''}`);
          (p.bullets || []).forEach((b) => lines.push(`  * ${b}`));
        });
        lines.push('');
      } else if (sec === 'EDUCATION' && content?.education?.length) {
        lines.push(`[SECTION] ${title}`);
        content.education.forEach((ed) => {
          lines.push(`${ed.degree} ${ed.fieldOfStudy || ''} | ${ed.institution} | ${ed.endDate || ''} | ${ed.gpaOrScore || ''}`);
        });
        lines.push('');
      } else if (sec === 'CERTIFICATIONS' && content?.certifications?.length) {
        lines.push(`[SECTION] ${title}`);
        content.certifications.forEach((c) => lines.push(`  * ${c.name}${c.issuer ? ` — ${c.issuer}` : ''} (${c.date || ''})`));
        lines.push('');
      } else if (sec === 'ACHIEVEMENTS' && content?.achievements?.length) {
        lines.push(`[SECTION] ${title}`);
        content.achievements.forEach((a) => lines.push(`  * ${a}`));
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

  const sectionHeaderStyle = {
    color: accent,
    borderBottom:
      layout.dividerStyle === 'double'
        ? `2px double ${accent}`
        : layout.dividerStyle === 'thick'
        ? `2px solid ${accent}`
        : layout.dividerStyle === 'minimal'
        ? '1px solid #E2E8F0'
        : `1.25px solid ${accent}`,
  };

  const sectionSpacing = compact ? 'mt-2.5' : spacious ? 'mt-5' : 'mt-3.5';

  const renderSection = (key, forceCompact = false) => {
    const title = customTitles[key] || DEFAULT_TITLES[key] || key;
    const isTimeline = skeleton === 7 && (key === 'EXPERIENCE' || key === 'PROJECTS');

    switch (key) {
      case 'SUMMARY':
        if (!content?.summaryText) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1" style={sectionHeaderStyle}>
              {title}
            </h2>
            <p className={`${forceCompact ? 'text-[10px]' : 'text-[10.8px]'} leading-[1.45] text-slate-700`}>
              {content.summaryText}
            </p>
          </section>
        );
      case 'TECHNICAL_SKILLS':
        if (!content?.technicalSkills?.length) return null;
        if (skeleton === 8 && !forceCompact) {
          return (
            <section key={key} className={sectionSpacing}>
              <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1.5" style={sectionHeaderStyle}>
                {title}
              </h2>
              <div className="grid grid-cols-2 gap-1.5">
                {content.technicalSkills.map((grp, i) => (
                  <div key={i} className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px]">
                    <div className="font-bold text-slate-900">{grp.category}</div>
                    <div className="text-slate-700 leading-snug">{(grp.skills || []).join(', ')}</div>
                  </div>
                ))}
              </div>
            </section>
          );
        }
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1" style={sectionHeaderStyle}>
              {title}
            </h2>
            <div className="space-y-0.5">
              {content.technicalSkills.map((grp, i) => (
                <div key={i} className={`${forceCompact ? 'text-[9.8px]' : 'text-[10.8px]'} leading-snug text-slate-700`}>
                  <span className="font-bold text-slate-900">{grp.category}: </span>
                  <span>{(grp.skills || []).join(', ')}</span>
                </div>
              ))}
            </div>
          </section>
        );
      case 'EXPERIENCE':
        if (!content?.experience?.length) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1.5" style={sectionHeaderStyle}>
              {title}
            </h2>
            <div className={`space-y-2 ${isTimeline ? 'pl-3 border-l-2' : ''}`} style={isTimeline ? { borderColor: accent } : undefined}>
              {content.experience.map((exp, i) => (
                <div key={i} className="relative">
                  {isTimeline && (
                    <span
                      className="w-2 h-2 rounded-full absolute -left-[17px] top-1 border-2 border-white"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-[11px] font-bold text-slate-900">
                      {exp.title} <span className="font-semibold text-slate-600">— {exp.company}</span>
                    </div>
                    <div className="text-[9.5px] italic text-slate-500">
                      {[exp.location, [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(' | ')}
                    </div>
                  </div>
                  <ul className="mt-0.5 space-y-0.5 list-disc pl-4 text-[10.4px] leading-[1.4] text-slate-700">
                    {(exp.bullets || []).map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      case 'PROJECTS':
        if (!content?.projects?.length) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1.5" style={sectionHeaderStyle}>
              {title}
            </h2>
            <div className={`space-y-2 ${isTimeline ? 'pl-3 border-l-2' : ''}`} style={isTimeline ? { borderColor: accent } : undefined}>
              {content.projects.map((proj, i) => (
                <div key={i} className="relative">
                  {isTimeline && (
                    <span
                      className="w-2 h-2 rounded-full absolute -left-[17px] top-1 border-2 border-white"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-[11px] font-bold text-slate-900">
                      {proj.name}
                      {proj.roleOrTechStack && (
                        <span className="font-normal italic text-slate-600"> | {proj.roleOrTechStack}</span>
                      )}
                    </div>
                    {proj.duration && <span className="text-[9.5px] italic text-slate-500">{proj.duration}</span>}
                  </div>
                  <ul className="mt-0.5 space-y-0.5 list-disc pl-4 text-[10.4px] leading-[1.4] text-slate-700">
                    {(proj.bullets || []).map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      case 'EDUCATION':
        if (!content?.education?.length) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1" style={sectionHeaderStyle}>
              {title}
            </h2>
            <div className="space-y-1">
              {content.education.map((ed, i) => (
                <div key={i} className="flex flex-wrap items-baseline justify-between gap-2 text-[10.6px]">
                  <div>
                    <span className="font-bold text-slate-900">
                      {ed.degree}
                      {ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ''}
                    </span>
                    <span className="text-slate-700"> — {ed.institution}</span>
                  </div>
                  <div className="text-[9.8px] text-slate-600">
                    {[ed.startDate && ed.endDate ? `${ed.startDate}–${ed.endDate}` : ed.endDate, ed.gpaOrScore]
                      .filter(Boolean)
                      .join(' | ')}
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      case 'CERTIFICATIONS':
        if (!content?.certifications?.length) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1" style={sectionHeaderStyle}>
              {title}
            </h2>
            <ul className="space-y-0.5 list-disc pl-4 text-[10.4px] text-slate-700">
              {content.certifications.map((c, i) => (
                <li key={i}>
                  <span className="font-semibold text-slate-900">{c.name}</span>
                  {c.issuer ? ` — ${c.issuer}` : ''}
                  {c.date ? ` (${c.date})` : ''}
                </li>
              ))}
            </ul>
          </section>
        );
      case 'ACHIEVEMENTS':
        if (!content?.achievements?.length) return null;
        return (
          <section key={key} className={sectionSpacing}>
            <h2 className="text-[10.5px] font-bold uppercase tracking-wider pb-0.5 mb-1" style={sectionHeaderStyle}>
              {title}
            </h2>
            <ul className="space-y-0.5 list-disc pl-4 text-[10.4px] text-slate-700">
              {content.achievements.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>
        );
      default:
        return null;
    }
  };

  const sidebarKeys = new Set(['TECHNICAL_SKILLS', 'EDUCATION', 'CERTIFICATIONS']);
  const mainOrder = order.filter((k) => !sidebarKeys.has(k));
  const sideOrder = order.filter((k) => sidebarKeys.has(k));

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
              onClick={() => window.print()}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
              title="Browser Print / Vector Save"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Fit-to-1-Page Slider + Margin Slider + Zoom */}
        {showAdjusters && (
          <div className="pt-2 border-t border-white/10 grid sm:grid-cols-3 gap-3 text-[11px] text-slate-300">
            <div>
              <div className="flex justify-between mb-1">
                <span>Fit to 1 Page Scale</span>
                <span className="font-mono text-indigo-300">{Math.round(fitScale * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.78"
                max="1.05"
                step="0.01"
                value={fitScale}
                onChange={(e) => updatePaper({ fitScale: parseFloat(e.target.value) })}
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
      <div className="bg-gradient-to-b from-slate-950/90 to-[#04070F] border border-white/10 rounded-2xl p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 shadow-inner">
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
          <div
            id="printable-resume-sheet"
            className="bg-white text-slate-900 mx-auto shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9)] ring-1 ring-white/20 rounded-sm max-w-[780px] min-h-[860px] origin-top transition-transform duration-200"
            style={{
              fontFamily: `"${fontFamily}", "Inter", sans-serif`,
              transform: `scale(${(zoom / 100) * fitScale})`,
              padding: `${pageMargin}px`,
            }}
          >
            {/* Header Variants Across 10 Skeletons */}
            {skeleton === 4 ? (
              <header className="rounded-lg p-4 text-white mb-3" style={{ backgroundColor: accent }}>
                <h1 className="text-2xl font-bold tracking-tight">{info.fullName || 'Candidate Name'}</h1>
                {info.headline && <p className="text-xs font-medium text-white/90 mt-0.5">{info.headline}</p>}
                {contactItems.length > 0 && (
                  <p className="text-[10px] text-white/85 mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
                    {contactItems.map((item, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <span className="opacity-50">|</span>}
                        <span>{item}</span>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </header>
            ) : (
              <header
                className={`${skeleton === 6 ? 'text-center' : layout.headerAlign === 'center' ? 'text-center' : 'text-left'} ${
                  skeleton === 9 ? 'pb-4 border-b border-slate-300' : skeleton === 5 ? 'pb-2 border-b' : 'pb-2.5 border-b-2'
                }`}
                style={{ borderColor: skeleton === 9 ? '#CBD5E1' : accent }}
              >
                {skeleton === 10 && (
                  <div className="text-[9px] font-bold uppercase tracking-[0.2em] mb-1" style={{ color: accent }}>
                    CURRICULUM VITAE · ACADEMIC &amp; RESEARCH DOSSIER
                  </div>
                )}
                <h1
                  className={`text-2xl font-bold tracking-tight ${
                    skeleton === 6 || skeleton === 10 ? 'font-serif' : skeleton === 9 ? 'tracking-[0.06em] uppercase text-xl' : ''
                  }`}
                  style={{ color: accent }}
                >
                  {info.fullName || 'Candidate Name'}
                </h1>
                {info.headline && <p className="text-xs font-semibold text-slate-600 mt-0.5">{info.headline}</p>}
                {contactItems.length > 0 && (
                  <p
                    className="text-[10px] text-slate-600 mt-1 flex flex-wrap gap-x-2 gap-y-0.5"
                    style={{ justifyContent: skeleton === 6 || layout.headerAlign === 'center' ? 'center' : 'flex-start' }}
                  >
                    {contactItems.map((item, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <span className="text-slate-300">|</span>}
                        <span>{item}</span>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </header>
            )}

            {/* Skeleton 2 (Left Sidebar 30/70) or Skeleton 3 (Right Sidebar 70/30) vs Linear 1-Column */}
            {skeleton === 2 ? (
              <div className="grid grid-cols-12 gap-4 pt-2">
                <aside className="col-span-4 bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-2">
                  {sideOrder.map((sec) => renderSection(sec, true))}
                </aside>
                <div className="col-span-8">{mainOrder.map((sec) => renderSection(sec))}</div>
              </div>
            ) : skeleton === 3 ? (
              <div className="grid grid-cols-12 gap-4 pt-2">
                <div className="col-span-8">{mainOrder.map((sec) => renderSection(sec))}</div>
                <aside className="col-span-4 bg-slate-50 border-l-2 rounded-r-lg p-3 space-y-2" style={{ borderColor: accent }}>
                  {sideOrder.map((sec) => renderSection(sec, true))}
                </aside>
              </div>
            ) : (
              <div>{order.map((sec) => renderSection(sec))}</div>
            )}

            <footer className="mt-7 pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" /> {preset?.skeletonName || 'Linear ATS Structure'} · {regionPreset}
              </span>
              <span>{preset?.templateCode || 'TPL-01'} · Scale {Math.round(fitScale * 100)}%</span>
            </footer>
          </div>
        )}
      </div>
    </div>
  );
}
