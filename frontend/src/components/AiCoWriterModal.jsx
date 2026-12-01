import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Loader2, CheckCircle2, Wand2, Plus, BookOpen, FileText } from 'lucide-react';
import { coWriterApi, extractErrorMessage } from '../api/client';

export default function AiCoWriterModal({
  open,
  mode = 'summary', // 'summary' | 'notes' | 'skills'
  onClose,
  profile,
  onApplySummary,
  onApplyBullets,
  onAddSkill,
  onToast,
}) {
  const [activeTab, setActiveTab] = useState(mode);
  const [loading, setLoading] = useState(false);

  // Summary Wizard state
  const [targetRole, setTargetRole] = useState(profile?.personalInfo?.headline || 'Java Full Stack Developer');
  const [educationOrStage, setEducationOrStage] = useState(
    profile?.education?.[0]?.degree
      ? `Final-Year ${profile.education[0].degree} ${profile.education[0].fieldOfStudy || ''} Student`
      : 'Final-Year CSE Student / Fresher'
  );
  const [topSkills, setTopSkills] = useState(
    (profile?.technicalSkills || []).flatMap((g) => g.skills || []).slice(0, 5).join(', ') || 'Java, Spring Boot, React, MySQL'
  );
  const [highlightProject, setHighlightProject] = useState(profile?.projects?.[0]?.name || 'CloudLedger Expense Engine');
  const [summaryOptions, setSummaryOptions] = useState([]);

  // Rough Notes Expander state
  const [roughNotes, setRoughNotes] = useState('');
  const [expandedBullets, setExpandedBullets] = useState([]);

  // Skill Suggester state
  const [projectText, setProjectText] = useState(
    (profile?.projects || []).map((p) => `${p.name} ${p.roleOrTechStack} ${(p.bullets || []).join(' ')}`).join(' ')
  );
  const [skillResult, setSkillResult] = useState(null);

  useEffect(() => {
    setActiveTab(mode);
  }, [mode, open]);

  if (!open) return null;

  const handleGenerateSummaries = async () => {
    setLoading(true);
    try {
      const res = await coWriterApi.generateSummary({
        targetRole,
        educationOrStage,
        topSkills,
        highlightProject,
      });
      setSummaryOptions(res.options || []);
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleExpandNotes = async () => {
    if (!roughNotes.trim()) {
      onToast?.('Paste rough project or work notes first.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await coWriterApi.expandNotes({
        roughNotes,
        targetRole,
        targetJd: '',
      });
      setExpandedBullets(res.bullets || []);
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSuggestSkills = async () => {
    setLoading(true);
    try {
      const existingSkills = (profile?.technicalSkills || []).flatMap((g) => g.skills || []);
      const res = await coWriterApi.suggestSkills({
        targetRole,
        projectText,
        existingSkills,
      });
      setSkillResult(res);
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-2xl bg-[#0B1120] border border-indigo-500/35 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-950/60 to-violet-950/40">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                Guided Student & Fresher AI Co-Writer
              </h3>
              <p className="text-[11px] text-slate-300">
                Anti-hallucination engine: converts casual notes into Google XYZ bullets with [Insert Metric] prompts.
              </p>
            </div>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-900/80 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="px-5 pt-3 flex gap-1.5 border-b border-white/10 pb-3 bg-[#090E1B]">
            {[
              { id: 'summary', label: '1. Summary Wizard (3 Options)', icon: FileText },
              { id: 'notes', label: '2. Rough Notes -> XYZ Bullets', icon: Wand2 },
              { id: 'skills', label: '3. Smart Skill & Coursework Suggest', icon: BookOpen },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  activeTab === id
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 text-xs">
            {activeTab === 'summary' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">Target Role</label>
                    <input
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                      placeholder="e.g. Backend Software Engineer"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">Education / Career Stage</label>
                    <input
                      value={educationOrStage}
                      onChange={(e) => setEducationOrStage(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                      placeholder="e.g. Final-Year CSE Student / Fresher"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">Top 3–5 Skills</label>
                    <input
                      value={topSkills}
                      onChange={(e) => setTopSkills(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                      placeholder="Java, Spring Boot, React, MySQL"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">1 Highlight Project</label>
                    <input
                      value={highlightProject}
                      onChange={(e) => setHighlightProject(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                      placeholder="e.g. CloudLedger Expense Engine"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateSummaries}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold shadow disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate 3 Tailored Summary Options
                </button>

                {summaryOptions.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    {summaryOptions.map((opt, i) => (
                      <div key={i} className="p-3 rounded-xl bg-slate-900/90 border border-white/10 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold text-[10px]">
                            {opt.style}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onApplySummary?.(opt.text);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px]"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Use This Summary
                          </button>
                        </div>
                        <p className="text-slate-200 leading-relaxed">{opt.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === 'notes' && (
              <>
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold text-slate-400 block">
                    Paste Rough Casual Notes, Internship Work, or GitHub README
                  </label>
                  <textarea
                    rows={4}
                    value={roughNotes}
                    onChange={(e) => setRoughNotes(e.target.value)}
                    className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                    placeholder="e.g. built a plant store with react and spring boot and razorpay payment gateway, also made admin dashboard"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRoughNotes('built a plant store e-commerce app with react, spring boot microservices, mysql database, and razorpay checkout')
                      }
                      className="text-[11px] text-indigo-300 hover:underline"
                    >
                      Try example: Plant Store Project Notes
                    </button>
                    <button
                      type="button"
                      onClick={handleExpandNotes}
                      disabled={loading}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold disabled:opacity-60"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                      Expand Into XYZ Bullets
                    </button>
                  </div>
                </div>

                {expandedBullets.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-300">Generated XYZ Bullets (Zero Hallucinated Metrics)</span>
                      {onApplyBullets && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyBullets(expandedBullets);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px]"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add All {expandedBullets.length} Bullets
                        </button>
                      )}
                    </div>
                    {expandedBullets.map((b, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 flex items-start justify-between gap-3">
                        <span className="text-slate-200 leading-relaxed">• {b}</span>
                        {onApplyBullets && (
                          <button
                            type="button"
                            onClick={() => {
                              onApplyBullets([b]);
                              onToast?.('Inserted bullet into your entry!', 'success');
                            }}
                            className="shrink-0 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-semibold"
                          >
                            + Add
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeTab === 'skills' && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">Target Role</label>
                    <input
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">Project / Context Text</label>
                    <input
                      value={projectText}
                      onChange={(e) => setProjectText(e.target.value)}
                      className="w-full bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSuggestSkills}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
                  Analyze & Suggest Categorized Skills
                </button>

                {skillResult && (
                  <div className="space-y-3 pt-2">
                    {Object.entries(skillResult.categorizedSuggestions || {}).map(([cat, list]) => (
                      <div key={cat} className="p-3 rounded-xl bg-slate-900/80 border border-white/10 space-y-2">
                        <div className="font-bold text-indigo-300 text-[11px]">{cat}</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(list || []).map((sk) => (
                            <button
                              key={sk}
                              type="button"
                              onClick={() => onAddSkill?.(cat, sk)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-200 text-[11px] font-semibold transition"
                            >
                              <Plus className="w-3 h-3" /> {sk}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    {(skillResult.recommendedCoursework || []).length > 0 && (
                      <div className="p-3 rounded-xl bg-slate-900/80 border border-white/10 space-y-1.5">
                        <div className="font-bold text-amber-300 text-[11px]">Relevant B.Tech / CS Coursework</div>
                        <div className="flex flex-wrap gap-1.5">
                          {skillResult.recommendedCoursework.map((cw) => (
                            <button
                              key={cw}
                              type="button"
                              onClick={() => onAddSkill?.('Core CS Coursework', cw)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-amber-200 text-[10.5px]"
                            >
                              <Plus className="w-3 h-3" /> {cw}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
