import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, MessageSquare, Sparkles, RefreshCw } from 'lucide-react';
import { coWriterApi, extractErrorMessage } from '../api/client';
import { profileToTailoredContent } from '../data/defaultProfile';

export default function InterviewPrepDrawer({ open, onClose, profile, jdMeta, missingKeywords = [], onToast }) {
  const [loading, setLoading] = useState(false);
  const [questions, setQuestions] = useState([]);
  const [expandedIdx, setExpandedIdx] = useState(0);

  const loadQuestions = async () => {
    setLoading(true);
    try {
      const res = await coWriterApi.interviewPrep({
        targetRole: jdMeta?.targetJobTitle || profile?.personalInfo?.headline || 'Software Development Engineer',
        targetCompany: jdMeta?.targetCompany || '',
        jobDescriptionText: jdMeta?.jobDescriptionText || '',
        missingKeywords,
        resumeContent: profileToTailoredContent(profile),
      });
      setQuestions(res.questions || []);
    } catch (e) {
      onToast?.(extractErrorMessage(e), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadQuestions();
  }, [open]);

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          className="w-full max-w-xl bg-[#0B1120] border-l border-white/10 h-full flex flex-col shadow-2xl"
        >
          <div className="p-5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-violet-950/60 to-indigo-950/40">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-violet-300" />
                Resume-to-Interview Prep Bridge
              </h3>
              <p className="text-[11px] text-slate-300">
                Custom technical, project deep-dive & JD gap questions generated directly from your live resume.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={loadQuestions}
                disabled={loading}
                className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-300 hover:text-white"
                title="Regenerate Questions"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-5 overflow-y-auto custom-scrollbar space-y-3 flex-1">
            {loading && (
              <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
                Analyzing your projects, experience & JD gaps to craft likely interview questions...
              </div>
            )}

            {!loading &&
              questions.map((q, idx) => {
                const isOpen = expandedIdx === idx;
                return (
                  <div key={idx} className="rounded-xl bg-slate-900/90 border border-white/10 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedIdx(isOpen ? -1 : idx)}
                      className="w-full text-left p-3.5 space-y-1 hover:bg-slate-900"
                    >
                      <span className="inline-block px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 text-[10px] font-bold">
                        {q.category}
                      </span>
                      <div className="text-xs font-bold text-white leading-snug">{q.question}</div>
                    </button>
                    {isOpen && (
                      <div className="px-3.5 pb-3.5 pt-1 border-t border-white/5 space-y-2 text-[11px]">
                        <div className="text-amber-300">
                          <span className="font-bold">What Interviewer Tests: </span>
                          {q.whatInterviewerTests}
                        </div>
                        <div className="p-2.5 rounded-lg bg-indigo-950/40 border border-indigo-500/25 text-slate-200 leading-relaxed">
                          <span className="font-bold text-indigo-300 inline-flex items-center gap-1 mb-0.5">
                            <Sparkles className="w-3 h-3" /> Winning Answer Framework:
                          </span>
                          <div>{q.answerFramework}</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
