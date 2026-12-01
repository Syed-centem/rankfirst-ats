import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UploadCloud,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  BookmarkPlus,
  SkipForward,
  Compass,
  Loader2,
  TrendingUp,
  Send,
  Copy,
  MessageSquare,
  Wand2,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import LivePaperCanvas from '../components/LivePaperCanvas';
import ScoreGauge from '../components/ScoreGauge';
import { jdApi, rolesApi, advisorApi, extractErrorMessage } from '../api/client';
import { SAMPLE_COMPANY_JD, profileToTailoredContent } from '../data/defaultProfile';

export default function JdGapStudio({
  profile,
  setProfile,
  selectedTemplate,
  user,
  onToast,
  onVersionSaved,
  loadedResumeContent,
  paperConfig,
  onPaperConfigChange,
  onOpenInterviewPrep,
}) {
  const [targetJobTitle, setTargetJobTitle] = useState(profile?.targetRole || 'Java Full Stack Developer');
  const [targetCompany, setTargetCompany] = useState('Razorpay');
  const [experienceLevel, setExperienceLevel] = useState(profile?.experienceLevel || 'STUDENT_FRESHER');
  const [jdText, setJdText] = useState(SAMPLE_COMPANY_JD);
  const [jdSource, setJdSource] = useState('TEXT');

  const [roleBlueprint, setRoleBlueprint] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [decisions, setDecisions] = useState({});
  const [buildResult, setBuildResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [building, setBuilding] = useState(false);

  const [outreach, setOutreach] = useState(null);
  const [outreachTab, setOutreachTab] = useState('cover');
  const [generatingOutreach, setGeneratingOutreach] = useState(false);

  const fileRef = useRef(null);

  useEffect(() => {
    fetchRoleBlueprint(targetJobTitle, experienceLevel);
  }, []);

  const fetchRoleBlueprint = async (role, level) => {
    try {
      const bp = await rolesApi.getBlueprint(role, level);
      setRoleBlueprint(bp);
    } catch {
      // silent fallback
    }
  };

  const handleUploadJdFile = async (file) => {
    if (!file) return;
    setAnalyzing(true);
    try {
      const res = await jdApi.uploadFile(
        file,
        { targetJobTitle, targetCompany, experienceLevel },
        user ? null : profile
      );
      setJdText(res.extractedJdText);
      setJdSource('UPLOADED_FILE');
      setAnalysis(res);
      setDecisions({});
      setBuildResult(null);
      onToast?.(`Parsed JD file "${file.name}" and detected ${res.missingPrompts.length} gap opportunities.`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAnalyzeJd = async () => {
    if (!jdText.trim()) {
      onToast?.('Please paste or upload a company Job Description first.', 'error');
      return;
    }
    setAnalyzing(true);
    try {
      await fetchRoleBlueprint(targetJobTitle, experienceLevel);
      const res = await jdApi.analyze({
        targetJobTitle,
        targetCompany,
        jobDescriptionText: jdText,
        jobDescriptionSource: jdSource,
        experienceLevel,
        guestProfile: user ? null : profile,
      });
      setAnalysis(res);
      setDecisions({});
      setBuildResult(null);
      onToast?.(`JD Scan Complete: ${res.currentScore.overallScore}/100 current rank.`, 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConsentDecision = async (prompt, action) => {
    const updatedDecisions = {
      ...decisions,
      [prompt.id]: {
        promptId: prompt.id,
        keyword: prompt.keyword,
        action,
        customBullet: prompt.suggestedBullet,
        skillTag: prompt.suggestedSkillTag,
        skillCategory: prompt.suggestedSkillCategory,
        targetSection: prompt.targetSection,
      },
    };
    setDecisions(updatedDecisions);
    await rebuildWithDecisions(Object.values(updatedDecisions));
  };

  const rebuildWithDecisions = async (decisionList) => {
    setBuilding(true);
    try {
      const res = await jdApi.build({
        templateId: selectedTemplate?.id || null,
        versionTitle: `${targetJobTitle} @ ${targetCompany || 'Target'}`,
        targetJobTitle,
        targetCompany,
        jobDescriptionSource: jdSource,
        jobDescriptionText: jdText,
        experienceLevel,
        decisions: decisionList,
        guestProfile: user ? null : profile,
      });
      setBuildResult(res);
      if (res.updatedMasterProfile && decisionList.some((d) => d.action === 'ADD_RESUME_AND_MASTER')) {
        setProfile(res.updatedMasterProfile);
      }
      if (res.savedToVault) {
        onVersionSaved?.();
      }
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setBuilding(false);
    }
  };

  const handleGenerateOutreach = async () => {
    setGeneratingOutreach(true);
    try {
      const res = await advisorApi.generateOutreach({
        targetJobTitle,
        targetCompany,
        jobDescriptionText: jdText,
        matchedKeywords: activeScore?.matchedKeywords || [],
        profile: buildResult?.updatedMasterProfile || profile,
      });
      setOutreach(res);
      onToast?.('Generated Cover Letter, LinkedIn DM & Referral Email!', 'success');
    } catch (err) {
      onToast?.(extractErrorMessage(err), 'error');
    } finally {
      setGeneratingOutreach(false);
    }
  };

  const copyOutreachText = (text) => {
    navigator.clipboard.writeText(text);
    onToast?.('Copied to clipboard!', 'success');
  };

  const activeScore = buildResult?.scoreBreakdown || analysis?.currentScore;
  const chartData = activeScore
    ? [
        { name: 'Keywords (40%)', score: activeScore.keywordMatchScore, fill: '#6366F1' },
        { name: 'Impact (25%)', score: activeScore.impactScore, fill: '#10B981' },
        { name: 'Parser (20%)', score: activeScore.parsabilityScore, fill: '#38BDF8' },
        { name: 'Semantic (15%)', score: activeScore.semanticContextScore, fill: '#F59E0B' },
      ]
    : [];

  const livePreviewContent =
    buildResult?.tailoredContent ||
    loadedResumeContent ||
    profileToTailoredContent(profile, roleBlueprint?.recommendedSectionOrder);

  return (
    <div className="grid xl:grid-cols-12 gap-5 items-start">
      {/* Left: JD Uploader + Role Blueprint + Consent Engine */}
      <div className="xl:col-span-6 space-y-4">
        <div className="studio-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                Company JD Uploader & Role Advisor
              </h2>
              <p className="text-xs text-slate-400">
                Upload a company JD file (.pdf, .docx, .txt) or paste text to launch the interactive gap-consent check.
              </p>
            </div>
            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  handleUploadJdFile(f);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5"
              >
                <UploadCloud className="w-3.5 h-3.5 text-indigo-400" />
                Upload JD File
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Target Role</label>
              <input
                value={targetJobTitle}
                onChange={(e) => setTargetJobTitle(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Company Name</label>
              <input
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Experience Tier</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="w-full bg-slate-900 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white"
              >
                <option value="STUDENT_FRESHER">Student / Fresher</option>
                <option value="EARLY_CAREER_1_3_YRS">1–3 Years</option>
                <option value="SENIOR_3_PLUS_YRS">Senior 3+ Years</option>
              </select>
            </div>
          </div>

          <textarea
            rows={5}
            value={jdText}
            onChange={(e) => {
              setJdText(e.target.value);
              setJdSource('TEXT');
            }}
            placeholder="Paste the company Job Description here..."
            className="w-full bg-slate-900 border border-white/10 rounded-xl p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyzeJd}
              className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <TrendingUp className="w-4 h-4" />}
              Analyze JD & Detect Gaps
            </button>
            <button
              type="button"
              disabled={building}
              onClick={() => rebuildWithDecisions(Object.values(decisions))}
              className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition disabled:opacity-60"
            >
              {building ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {user ? 'Build & Save' : 'Build Preview'}
            </button>
            <button
              type="button"
              disabled={generatingOutreach}
              onClick={handleGenerateOutreach}
              className="py-2.5 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              {generatingOutreach ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Cover Letter & DM
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenInterviewPrep?.(
                  { targetJobTitle, targetCompany, jobDescriptionText: jdText },
                  activeScore?.missingKeywords || []
                )
              }
              className="py-2.5 px-3.5 rounded-xl bg-violet-600/20 hover:bg-violet-600/35 border border-violet-500/35 text-violet-200 text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Practice Likely Interview Questions
            </button>
          </div>
        </div>

        {/* Cover Letter & Recruiter Outreach Drawer */}
        <AnimatePresence>
          {outreach && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="studio-panel rounded-2xl p-4 space-y-3 border-indigo-500/35"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {[
                    ['cover', 'Cover Letter'],
                    ['dm', 'LinkedIn DM (<300 chars)'],
                    ['referral', 'Referral Email'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setOutreachTab(id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                        outreachTab === id ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    copyOutreachText(
                      outreachTab === 'cover'
                        ? outreach.coverLetter
                        : outreachTab === 'dm'
                        ? outreach.linkedInColdDm
                        : outreach.referralEmail
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <pre className="text-xs text-slate-200 bg-slate-950 border border-white/10 rounded-xl p-3 whitespace-pre-wrap font-sans leading-relaxed max-h-56 overflow-y-auto custom-scrollbar">
                {outreachTab === 'cover'
                  ? outreach.coverLetter
                  : outreachTab === 'dm'
                  ? outreach.linkedInColdDm
                  : outreach.referralEmail}
              </pre>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Role Strategy Blueprint Card */}
        {roleBlueprint && (
          <div className="studio-panel rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-300 inline-flex items-center gap-1.5">
                <Compass className="w-4 h-4" />
                Role Strategy Advisor: {roleBlueprint.roleName}
              </span>
              <span className="text-[10px] font-mono text-slate-400">{roleBlueprint.experienceLevel}</span>
            </div>
            <p className="text-[11px] text-slate-300">{roleBlueprint.rationale}</p>
            <div className="text-[11px]">
              <span className="text-slate-400 font-semibold">Optimal Section Order: </span>
              <span className="font-mono text-emerald-400">
                {roleBlueprint.recommendedSectionOrder.join(' → ')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {roleBlueprint.acronymPairs.map((pair) => (
                <span key={pair} className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/25 text-[10px] text-indigo-200">
                  {pair}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Live ATS Score Breakdown + Keyword Diff */}
        {activeScore && (
          <div className="studio-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <ScoreGauge
                  score={activeScore.overallScore}
                  size={86}
                  label=""
                />
                <div>
                  <div className="text-xs text-slate-400">Live ATS Priority Rank</div>
                  <span
                    className={`mt-1 inline-block px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold border ${
                      activeScore.priorityRankTier === '#1_TOP_PRIORITY'
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                        : activeScore.priorityRankTier === 'STRONG_CONTENDER'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                        : 'bg-red-500/15 text-red-400 border-red-500/40'
                    }`}
                  >
                    {activeScore.priorityRankTier}
                  </span>
                </div>
              </div>

              {analysis && (
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Projected Potential</div>
                  <div className="font-mono text-base font-bold text-emerald-400">
                    Up to {analysis.projectedMaxScore}/100
                  </div>
                </div>
              )}
            </div>

            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 12, right: 16 }}>
                  <XAxis type="number" domain={[0, 100]} hide />
                  <YAxis type="category" dataKey="name" width={115} tick={{ fill: '#CBD5E1', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', fontSize: 12 }} />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={16}>
                    {chartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Matched vs Missing Keyword Pills */}
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                  Matched JD Keywords ({activeScore.matchedKeywords?.length || 0})
                </div>
                <div className="flex flex-wrap gap-1">
                  {(activeScore.matchedKeywords || []).map((k) => (
                    <span key={k} className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono">
                      ✓ {k}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-red-400 mb-1.5">
                  Missing JD Keywords ({activeScore.missingKeywords?.length || 0})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(activeScore.missingKeywords || []).map((k) => {
                    const matchedPrompt = (analysis?.missingPrompts || []).find(
                      (p) => p.keyword?.toLowerCase() === k.toLowerCase()
                    );
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          if (matchedPrompt) {
                            handleConsentDecision(matchedPrompt, 'ADD_RESUME_ONLY');
                          } else {
                            handleConsentDecision(
                              {
                                id: `kw-${k}`,
                                keyword: k,
                                suggestedSkillTag: k,
                                suggestedSkillCategory: 'Target JD Skills',
                                targetSection: 'PROJECTS',
                                suggestedBullet: `Engineered production workflow incorporating ${k} for ${targetJobTitle}, achieving [Insert Metric] throughput improvement.`,
                              },
                              'ADD_RESUME_ONLY'
                            );
                          }
                        }}
                        className="px-2 py-0.5 rounded bg-red-500/15 hover:bg-indigo-600/30 border border-red-500/30 hover:border-indigo-400 text-red-200 hover:text-white text-[10px] font-mono inline-flex items-center gap-1 transition"
                        title="1-Click: Add & Weave Into Bullet"
                      >
                        ✕ {k} · <Wand2 className="w-2.5 h-2.5 text-amber-300" /> +Weave
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Missing-Requirement Consent Prompts */}
        {analysis && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Missing JD Requirements ({analysis.missingPrompts.length})
              </h3>
              <span className="text-[11px] text-slate-400">Ethical Consent-to-Add Prompts</span>
            </div>

            {analysis.missingPrompts.length === 0 ? (
              <div className="studio-panel rounded-xl p-4 text-xs text-emerald-300 flex items-center gap-2 border-emerald-500/30">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                All extracted JD requirements are already covered in your Master Profile!
              </div>
            ) : (
              <AnimatePresence>
                {analysis.missingPrompts.map((prompt) => {
                  const chosen = decisions[prompt.id]?.action;
                  return (
                    <motion.div
                      key={prompt.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`studio-panel rounded-2xl p-4 space-y-2.5 border ${
                        chosen && chosen !== 'SKIP'
                          ? 'border-emerald-500/40 bg-emerald-950/15'
                          : chosen === 'SKIP'
                          ? 'opacity-60 border-white/5'
                          : 'border-amber-500/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{prompt.keyword}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">
                            {prompt.priorityLevel} · +{prompt.estimatedScoreGain} pts
                          </span>
                        </div>
                        {chosen && (
                          <span className="text-[11px] font-mono text-emerald-400">
                            {chosen === 'SKIP' ? 'Skipped' : 'Added to Resume'}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-amber-200/90 leading-relaxed bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5">
                        {prompt.warningMessage}
                      </p>

                      <div className="text-[11px] bg-slate-900/90 rounded-lg p-2.5 border border-white/5 space-y-1">
                        <div>
                          <span className="text-slate-400">Suggested Skill Tag: </span>
                          <span className="font-semibold text-indigo-300">{prompt.suggestedSkillTag}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Suggested Bullet ({prompt.targetSection}): </span>
                          <span className="text-slate-200">{prompt.suggestedBullet}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleConsentDecision(prompt, 'ADD_RESUME_ONLY')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                            chosen === 'ADD_RESUME_ONLY'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          }`}
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Add &amp; Weave Into Bullet
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConsentDecision(prompt, 'ADD_RESUME_AND_MASTER')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                            chosen === 'ADD_RESUME_AND_MASTER'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Add to Both Resume & Master Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConsentDecision(prompt, 'SKIP')}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-400 border border-white/10 inline-flex items-center gap-1"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                          Skip
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        )}
      </div>

      {/* Right: Live Split-Screen Paper Preview Canvas */}
      <div className="xl:col-span-6 xl:sticky xl:top-20 h-[calc(100vh-7rem)]">
        <LivePaperCanvas
          content={livePreviewContent}
          template={selectedTemplate}
          onToast={onToast}
          paperConfig={paperConfig}
          onPaperConfigChange={onPaperConfigChange}
          user={user}
          onOpenInterviewPrep={() =>
            onOpenInterviewPrep?.(
              { targetJobTitle, targetCompany, jobDescriptionText: jdText },
              activeScore?.missingKeywords || []
            )
          }
        />
      </div>
    </div>
  );
}
