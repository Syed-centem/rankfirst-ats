import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Key, Sparkles, CheckCircle2, AlertCircle, Loader2, Eye, EyeOff, Trash2, ShieldCheck, ExternalLink } from 'lucide-react';
import { coWriterApi, extractErrorMessage } from '../api/client';

export default function AiSettingsModal({ open, onClose, onAiConfigChanged, onToast }) {
  const [provider, setProvider] = useState(() => localStorage.getItem('rf_ai_provider') || 'BUILTIN');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('rf_gemini_key') || '');
  const [openaiKey, setOpenaiKey] = useState(() => localStorage.getItem('rf_openai_key') || '');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null); // { ok: bool, text: string }

  useEffect(() => {
    if (open) {
      setProvider(localStorage.getItem('rf_ai_provider') || 'BUILTIN');
      setGeminiKey(localStorage.getItem('rf_gemini_key') || '');
      setOpenaiKey(localStorage.getItem('rf_openai_key') || '');
      setStatusMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const persistAndNotify = (nextProv, gKey, oKey) => {
    localStorage.setItem('rf_ai_provider', nextProv);
    if (gKey?.trim()) localStorage.setItem('rf_gemini_key', gKey.trim());
    else localStorage.removeItem('rf_gemini_key');

    if (oKey?.trim()) localStorage.setItem('rf_openai_key', oKey.trim());
    else localStorage.removeItem('rf_openai_key');

    onAiConfigChanged?.({
      provider: nextProv,
      hasGemini: !!gKey?.trim(),
      hasOpenAi: !!oKey?.trim(),
    });
  };

  const handleTestAndSave = async () => {
    if (provider === 'BUILTIN') {
      persistAndNotify('BUILTIN', '', '');
      onToast?.('Switched to Built-In Free ATS Engine (no key required).', 'info');
      onClose();
      return;
    }

    const activeKey = provider === 'GEMINI' ? geminiKey.trim() : openaiKey.trim();
    if (!activeKey) {
      setStatusMsg({ ok: false, text: `Please paste your ${provider === 'GEMINI' ? 'Google Gemini' : 'OpenAI'} API key first.` });
      return;
    }

    setTesting(true);
    setStatusMsg(null);
    try {
      const res = await coWriterApi.testKey({ provider, apiKey: activeKey });
      if (res.valid) {
        persistAndNotify(provider, geminiKey, openaiKey);
        setStatusMsg({ ok: true, text: res.message });
        onToast?.(res.message, 'success');
      } else {
        setStatusMsg({ ok: false, text: res.message || 'Key verification failed.' });
      }
    } catch (e) {
      setStatusMsg({ ok: false, text: extractErrorMessage(e) });
    } finally {
      setTesting(false);
    }
  };

  const handleClearKeys = () => {
    setProvider('BUILTIN');
    setGeminiKey('');
    setOpenaiKey('');
    persistAndNotify('BUILTIN', '', '');
    setStatusMsg({ ok: true, text: 'Keys cleared from browser storage. Using Built-In Free ATS Engine.' });
    onToast?.('API keys cleared — reverted to Built-In Free ATS Engine.', 'info');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-lg bg-[#0B1120] border border-indigo-500/35 rounded-2xl shadow-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-indigo-950/60 to-violet-950/40">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                Optional AI Provider Settings (Gemini / OpenAI)
              </h3>
              <p className="text-[11px] text-slate-300">
                Bring your own key for peak generative quality, or keep the built-in free engine.
              </p>
            </div>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 text-xs">
            {/* Provider Selector Cards */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'BUILTIN', title: 'Built-In Free', sub: 'Offline Deterministic' },
                { id: 'GEMINI', title: 'Google Gemini', sub: 'gemini-2.0-flash' },
                { id: 'OPENAI', title: 'OpenAI GPT', sub: 'gpt-4o-mini' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setProvider(opt.id);
                    setStatusMsg(null);
                  }}
                  className={`p-3 rounded-xl border text-left transition ${
                    provider === opt.id
                      ? 'bg-indigo-600/20 border-indigo-400 text-white shadow'
                      : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center gap-1">
                    {opt.id !== 'BUILTIN' && <Sparkles className="w-3 h-3 text-amber-300" />}
                    {opt.title}
                  </div>
                  <div className="text-[10px] opacity-80 mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>

            {provider === 'BUILTIN' && (
              <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Built-In Free Engine Active
                </div>
                <p className="text-[11px] text-emerald-100/85 leading-relaxed">
                  All features (Summary Wizard, XYZ Bullets, Diff Transparency, Skill Suggester, and Interview Prep) run reliably without needing any API key. Add Gemini or OpenAI anytime if you want full generative LLM prose.
                </p>
              </div>
            )}

            {provider === 'GEMINI' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">Google Gemini API Key</label>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10.5px] text-indigo-300 hover:underline inline-flex items-center gap-1"
                  >
                    Get free key in Google AI Studio <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-900 border border-white/10 rounded-xl pl-3 pr-9 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {provider === 'OPENAI' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">OpenAI API Key</label>
                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10.5px] text-indigo-300 hover:underline inline-flex items-center gap-1"
                  >
                    OpenAI API Keys <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder="sk-proj-..."
                    className="w-full bg-slate-900 border border-white/10 rounded-xl pl-3 pr-9 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-white"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Security Notice */}
            <div className="text-[10.5px] text-slate-400 bg-slate-900/70 border border-white/5 rounded-lg p-2.5">
              🔒 Privacy: Your API key is stored <strong className="text-slate-200">only in your browser localStorage</strong> and forwarded in request headers during AI actions—never saved in our database.
            </div>

            {statusMsg && (
              <div
                className={`p-2.5 rounded-xl border text-[11px] flex items-center gap-2 ${
                  statusMsg.ok
                    ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-200'
                    : 'bg-rose-950/40 border-rose-500/35 text-rose-200'
                }`}
              >
                {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={handleClearKeys}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Clear Keys
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={testing}
                  onClick={handleTestAndSave}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow disabled:opacity-60"
                >
                  {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  {provider === 'BUILTIN' ? 'Use Built-In Engine' : 'Test & Save Key'}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
