import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  UploadCloud,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  FileSearch,
  ShieldCheck,
  Zap,
  Loader2,
  Target,
  LayoutGrid,
  Wand2,
  FileCheck2,
  Lock,
  MailCheck,
  Printer,
  BarChart3,
} from 'lucide-react';
import ScoreGauge from '../components/ScoreGauge';
import { rescueApi, extractErrorMessage } from '../api/client';
import { SAMPLE_MESSY_RESUME_TEXT } from '../data/defaultProfile';

const ATS_VENDORS = ['Workday ATS', 'Greenhouse', 'iCIMS', 'Oracle Taleo', 'Lever', '2027 LLM Semantic Ranker'];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Rescue Legacy Resume',
    desc: 'Detect scrambled multi-column tables, non-standard headings & low metric density.',
    view: 'rescue',
    icon: FileSearch,
    accent: 'text-indigo-400',
  },
  {
    step: '02',
    title: 'STAR Impact Studio',
    desc: 'Rewrite weak bullets into quantified STAR achievements & reorder sections cleanly.',
    view: 'master-profile',
    icon: Wand2,
    accent: 'text-violet-400',
  },
  {
    step: '03',
    title: 'JD Gap-Consent & Outreach',
    desc: 'Cross-reference company JDs, approve missing skills ethically, & draft cover letters.',
    view: 'jd-studio',
    icon: Target,
    accent: 'text-emerald-400',
  },
  {
    step: '04',
    title: '100 Patterns & 5 Exports',
    desc: 'Preview live on white paper and download PDF, DOCX, TXT, LaTeX, or JSON.',
    view: 'templates',
    icon: LayoutGrid,
    accent: 'text-sky-400',
  },
];

export default function RescueLandingView({ onApplyRescuedProfile, onNavigate, onToast, user, onOpenAuth }) {
  const [auditResult, setAuditResult] = useState(null);
  const [rawText, setRawText] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  const handleFileUpload = async (file) => {
    if (!file) return;
    setSelectedFile(file);
    setLoading(true);
    try {
      const res = await rescueApi.uploadFile(file);
      setAuditResult(res);
      if (res.rawExtractedText) {
        setRawText(res.rawExtractedText);
      }
      onToast?.(`Audited "${res.fileName}" — Legacy ATS Score: ${res.legacyAtsScore}/100`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAuditSampleOrText = async (textToAudit) => {
    if (textToAudit === undefined && !rawText.trim() && selectedFile) {
      await handleFileUpload(selectedFile);
      return;
    }
    const target = (textToAudit ?? rawText).trim();
    if (!target) {
      onToast?.('Please paste resume text or upload a .pdf / .docx file.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await rescueApi.auditText(target, selectedFile?.name || 'legacy-resume.txt');
      setAuditResult(res);
      onToast?.('Legacy Resume Diagnostic Audit completed!', 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  const severityBadge = (sev) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-red-500/15 text-red-400 border-red-500/30';
      case 'HIGH':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'MEDIUM':
        return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
      default:
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="grid lg:grid-cols-12 gap-6 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-7 studio-panel studio-glow-border rounded-3xl p-6 sm:p-9 flex flex-col justify-between relative overflow-hidden"
        >
          <div className="absolute -top-28 -right-20 w-80 h-80 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 text-xs font-semibold mb-5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Production ATS Architect · AES-256 Encrypted · Verified Career Vault
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Beat Enterprise ATS Filters.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-violet-300 to-emerald-400">
                Land 3x More Interviews.
              </span>
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Upload any legacy PDF or DOCX resume to uncover silent Workday, Greenhouse, iCIMS, and Taleo parser
              failures—then ethically close Job Description gaps, rewrite bullets using Google XYZ &amp; STAR metrics,
              and print lossless 1-page resumes across 100 recruiter-grade templates.
            </p>

            {/* ATS Trust Strip */}
            <div className="mt-5 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-1">Engineered To Pass:</span>
              {ATS_VENDORS.map((vendor) => (
                <span
                  key={vendor}
                  className="px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-white/10 text-[11px] font-mono text-slate-300"
                >
                  {vendor}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-7 grid sm:grid-cols-3 gap-3 relative z-10">
            {[
              { icon: ShieldCheck, title: 'AES-256 Encrypted Vault', sub: 'Zero-leak encrypted storage & real OTP' },
              { icon: Zap, title: 'JD Match & XYZ AI Rewrite', sub: 'Ethical gap closure & instant scoring' },
              { icon: FileCheck2, title: '100 Templates · 1-Page Fit', sub: 'Exact print parity + PDF, DOCX & LaTeX' },
            ].map(({ icon: Icon, title, sub }) => (
              <div key={title} className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 studio-card-hover">
                <div className="w-7 h-7 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-2">
                  <Icon className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="text-xs font-bold text-white">{title}</div>
                <div className="text-[11px] text-slate-400 mt-0.5">{sub}</div>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap gap-3 relative z-10">
            {!user && onOpenAuth ? (
              <button
                onClick={onOpenAuth}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-lg shadow-indigo-600/30"
              >
                Create Free Verified Account
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => onNavigate('master-profile')}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-lg shadow-indigo-600/30"
              >
                Open My Encrypted Profile Builder
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => onNavigate('jd-studio')}
              className="px-5 py-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center gap-2 transition"
            >
              Launch JD Match Studio
            </button>
            <button
              onClick={() => onNavigate('templates')}
              className="px-5 py-3 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-white/10 text-sm font-semibold transition"
            >
              Browse 100 ATS Templates
            </button>
          </div>
        </motion.div>

        {/* Instant Rescue Dropzone */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.06 }}
          className="lg:col-span-5 studio-panel rounded-3xl p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-indigo-400" />
                Instant Resume Rescue Scanner
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                LIVE AUDIT
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Drop any `.pdf`, `.docx`, `.txt`, or LinkedIn PDF export—or paste raw text below for an instant diagnostic audit.
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="mt-4 border-2 border-dashed border-indigo-500/40 hover:border-indigo-400 rounded-2xl p-5 text-center cursor-pointer bg-slate-900/70 hover:bg-slate-900 transition relative overflow-hidden"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleFileUpload(f);
                }}
              />
              {loading ? (
                <div className="flex flex-col items-center gap-2 py-3">
                  <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                  <span className="text-xs font-medium text-indigo-200">Running PDFBox / POI layout & keyword audit...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mb-1">
                    <UploadCloud className="w-6 h-6 text-indigo-400" />
                  </div>
                  <span className="text-sm font-semibold text-white">
                    {selectedFile ? `Loaded: ${selectedFile.name}` : 'Click or Drop Bad Resume (.PDF / .DOCX / .TXT)'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {selectedFile ? 'Click to upload a different file · Audit ran automatically' : 'Max 15MB · Instant extraction & rescue'}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-medium text-slate-300">Extracted / pasted resume text</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    setRawText(SAMPLE_MESSY_RESUME_TEXT);
                    handleAuditSampleOrText(SAMPLE_MESSY_RESUME_TEXT);
                  }}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold"
                >
                  Load & Scan Messy Sample
                </button>
              </div>
              <textarea
                rows={4}
                value={rawText}
                onChange={(e) => {
                  setRawText(e.target.value);
                  setSelectedFile(null);
                }}
                placeholder="Paste raw text from your current resume..."
                className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleAuditSampleOrText()}
            className="mt-3 w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition shadow-lg shadow-emerald-600/20 disabled:opacity-50"
          >
            Run Diagnostic Rescue Audit
          </button>
        </motion.div>
      </section>

      {/* 4-Step Interactive Workflow Journey */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {PIPELINE_STEPS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.button
              key={item.step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * idx }}
              whileHover={{ y: -3 }}
              onClick={() => onNavigate(item.view)}
              className="studio-panel studio-card-hover rounded-2xl p-4.5 text-left group"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/5 text-slate-300 border border-white/10">
                  STEP {item.step}
                </span>
                <div className="w-8 h-8 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Icon className={`w-4 h-4 ${item.accent}`} />
                </div>
              </div>
              <div className="text-sm font-bold text-white group-hover:text-indigo-300 transition flex items-center justify-between">
                <span>{item.title}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-indigo-400" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">{item.desc}</p>
            </motion.button>
          );
        })}
      </section>

      {/* Before vs After ATS Parser Comparison with Animated Score Gauges */}
      <section className="studio-panel rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white">
              {auditResult ? `Rescue Diagnostic Report: ${auditResult.fileName}` : 'Before vs. After ATS Parser Intelligence'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {auditResult
                ? auditResult.parserRiskSummary
                : 'See how RankFirst transforms multi-column scrambled PDFs into clean #1 Top-Priority linear structures.'}
            </p>
          </div>
          {auditResult && (
            <button
              onClick={() => {
                onApplyRescuedProfile(auditResult.parsedProfile);
                onNavigate('master-profile');
              }}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-2 transition shadow-lg shadow-indigo-600/25"
            >
              Auto-Fill Into Master Profile & Edit
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {/* BEFORE */}
          <div className="rounded-2xl bg-slate-950/90 border border-red-500/25 p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-400">
                  <AlertTriangle className="w-4 h-4" />
                  BEFORE — Legacy ATS Parser Output
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">Workday / Taleo / iCIMS extraction risks</p>
              </div>
              <ScoreGauge
                score={auditResult ? auditResult.legacyAtsScore : 44}
                size={84}
                label=""
              />
            </div>

            {auditResult ? (
              <div className="space-y-3">
                <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                  {auditResult.issues.map((issue, idx) => (
                    <div key={idx} className="rounded-xl bg-slate-900/90 border border-white/5 p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-bold text-white">{issue.title}</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${severityBadge(issue.severity)}`}>
                          {issue.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{issue.detail}</p>
                    </div>
                  ))}
                </div>
                <pre className="text-[11px] font-mono text-slate-400 bg-slate-900 p-3 rounded-xl max-h-36 overflow-y-auto whitespace-pre-wrap border border-white/5">
                  {auditResult.rawExtractedText}
                </pre>
              </div>
            ) : (
              <pre className="text-[11px] font-mono text-red-300/80 bg-slate-900/80 p-4 rounded-xl leading-relaxed whitespace-pre-wrap border border-white/5">
{`[SCRAMBLED 2-COLUMN WORKDAY PARSE]
ROHAN VERMA      TOOLBOX: Java, HTML
About Me         CAREER HISTORY
Creative coder   Intern @ WebSpark
looking for job  - helped fix bugs
[ERR: Missing Email/Phone in header]
[ERR: Non-standard heading "Toolbox"]
[ERR: 0 quantified impact metrics]`}
              </pre>
            )}
          </div>

          {/* AFTER */}
          <div className="rounded-2xl bg-slate-950/90 border border-emerald-500/30 p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  AFTER — RankFirst #1 Top-Priority Architecture
                </span>
                <p className="text-[11px] text-slate-400 mt-0.5">Clean single-column & STAR-ready schema</p>
              </div>
              <ScoreGauge
                score={auditResult ? auditResult.rescuedProjectedScore : 96}
                size={84}
                label=""
              />
            </div>

            {auditResult ? (
              <div className="space-y-3 text-xs text-slate-200 bg-slate-900/70 rounded-xl p-4 border border-white/5 max-h-[380px] overflow-y-auto custom-scrollbar">
                <div>
                  <div className="font-bold text-sm text-white">
                    {auditResult.parsedProfile.personalInfo.fullName}
                  </div>
                  {auditResult.parsedProfile.personalInfo.headline && (
                    <div className="text-[11px] text-indigo-300 font-medium mt-0.5">
                      {auditResult.parsedProfile.personalInfo.headline}
                    </div>
                  )}
                  <div className="text-slate-400 font-mono text-[11px] mt-0.5">
                    {[
                      auditResult.parsedProfile.personalInfo.email || 'Missing Email',
                      auditResult.parsedProfile.personalInfo.phone || 'Missing Phone',
                      auditResult.parsedProfile.personalInfo.linkedinUrl || auditResult.parsedProfile.personalInfo.githubUrl || 'Missing Portfolio URL',
                    ].join(' | ')}
                  </div>
                </div>

                {auditResult.parsedProfile.summaryText && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-sky-400 font-bold">
                      Parsed Summary
                    </span>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      {auditResult.parsedProfile.summaryText}
                    </p>
                  </div>
                )}

                <div>
                  <span className="text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
                    Extracted Skills ({(auditResult.parsedProfile.technicalSkills?.[0]?.skills || []).length})
                  </span>
                  {(auditResult.parsedProfile.technicalSkills?.[0]?.skills || []).length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {auditResult.parsedProfile.technicalSkills[0].skills.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px]">
                          {s}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-400 mt-0.5">No explicit technical skills detected in pasted text.</p>
                  )}
                </div>

                {auditResult.parsedProfile.experience?.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-violet-400 font-bold">
                      Parsed Experience ({auditResult.parsedProfile.experience.length})
                    </span>
                    <div className="mt-1 space-y-1.5">
                      {auditResult.parsedProfile.experience.map((exp, i) => (
                        <div key={i} className="text-[11px] text-slate-300 bg-slate-950/60 rounded-lg p-2 border border-white/5">
                          <div className="font-semibold text-white">
                            {exp.title}{exp.company ? ` — ${exp.company}` : ''} {(exp.startDate || exp.endDate) ? `(${[exp.startDate, exp.endDate].filter(Boolean).join(' – ')})` : ''}
                          </div>
                          {exp.bullets?.slice(0, 2).map((b, bi) => (
                            <div key={bi} className="text-slate-400 pl-2 mt-0.5">• {b}</div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {auditResult.parsedProfile.projects?.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-teal-400 font-bold">
                      Parsed Projects ({auditResult.parsedProfile.projects.length})
                    </span>
                    <div className="mt-1 space-y-1">
                      {auditResult.parsedProfile.projects.map((p, i) => (
                        <div key={i} className="text-[11px] text-slate-300">
                          • <span className="font-semibold text-white">{p.name}</span>{p.roleOrTechStack ? ` (${p.roleOrTechStack})` : ''}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {auditResult.parsedProfile.education?.length > 0 && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">
                      Parsed Education
                    </span>
                    {auditResult.parsedProfile.education.map((ed, i) => (
                      <div key={i} className="text-[11px] text-slate-300 mt-0.5">
                        {ed.institution}{ed.degree ? ` — ${ed.degree}` : ''}{ed.endDate ? ` (${ed.endDate})` : ''}{ed.gpaOrScore ? ` · ${ed.gpaOrScore}` : ''}
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <span className="text-[10px] uppercase tracking-wider text-indigo-400 font-bold">
                    Recommended Fixes
                  </span>
                  <ul className="mt-1 space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                    {auditResult.issues.map((i, idx) => (
                      <li key={idx}>{i.fixApplied}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <pre className="text-[11px] font-mono text-emerald-300/90 bg-slate-900/80 p-4 rounded-xl leading-relaxed whitespace-pre-wrap border border-white/5">
{`ROHAN VERMA — Java Full Stack Developer
rohan@email.com | +91-98xxx-xxxxx | linkedin.com/in/rohan

TECHNICAL SKILLS
Backend: Java 17, Spring Boot, MySQL, RESTful APIs
Frontend: React, Tailwind CSS, JavaScript, Git

EXPERIENCE
Software Engineering Intern — WebSpark Solutions
• Engineered 8+ Spring Boot REST APIs & optimized MySQL queries,
  cutting response latency by 38% across 2,000+ daily requests.`}
              </pre>
            )}
          </div>
        </div>
      </section>

      {/* SaaS Value Pillars & Promotion Showcase */}
      <section className="studio-panel studio-glow-border rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Why Top Engineers &amp; Graduates Switch to RankFirst ATS
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              One Secure Workspace From Legacy Resume Rescue to Signed Offer
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-3xl">
              Built for real job hunts: verified email ownership, AES-256 encrypted career data, pixel-accurate 1-page printing, and recruiter link analytics.
            </p>
          </div>
          {!user && onOpenAuth && (
            <button
              onClick={onOpenAuth}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold inline-flex items-center gap-2 shrink-0 transition shadow-lg shadow-emerald-600/20"
            >
              Verify Email &amp; Claim Free Vault
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              icon: Lock,
              color: 'text-emerald-400',
              bg: 'bg-emerald-500/10 border-emerald-500/25',
              title: 'AES-256-GCM Vault Encryption',
              desc: 'Your phone number, career history, education, and project records are encrypted at rest inside MySQL and strictly protected by CSP & HSTS headers.',
            },
            {
              icon: MailCheck,
              color: 'text-sky-400',
              bg: 'bg-sky-500/10 border-sky-500/25',
              title: 'Real Email OTP Verification',
              desc: 'Every new account verifies real inbox ownership via a time-limited 6-digit OTP code with brute-force cooldowns and JWT token rotation.',
            },
            {
              icon: Printer,
              color: 'text-indigo-400',
              bg: 'bg-indigo-500/10 border-indigo-500/25',
              title: 'Lossless 1-Page Print Parity',
              desc: 'What you see on the live paper canvas is what prints to PDF—no clipped lines, no blank half-pages, and zero watermark headers or footers.',
            },
            {
              icon: Target,
              color: 'text-amber-400',
              bg: 'bg-amber-500/10 border-amber-500/25',
              title: 'Real JD Match & Google XYZ AI',
              desc: 'Paste any company Job Description to uncover missing required skills, approve additions ethically, and rewrite weak bullets into quantified XYZ wins.',
            },
            {
              icon: LayoutGrid,
              color: 'text-violet-400',
              bg: 'bg-violet-500/10 border-violet-500/25',
              title: '100 Verified Templates (10 Layouts)',
              desc: 'Switch seamlessly across classic Ivy League single-column, technical grids, clean split headers, and India/US/UK/EU formatting presets.',
            },
            {
              icon: BarChart3,
              color: 'text-rose-400',
              bg: 'bg-rose-500/10 border-rose-500/25',
              title: 'Trackable /r/:slug & Job Kanban',
              desc: 'Publish live web resumes with recruiter view analytics and organize Saved, Applied, Interviewing, and Offer roles against exact tailored versions.',
            },
          ].map(({ icon: Icon, color, bg, title, desc }) => (
            <div key={title} className="rounded-2xl bg-slate-900/75 border border-white/10 p-4 space-y-2 studio-card-hover">
              <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${bg}`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <h3 className="text-sm font-bold text-white">{title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
