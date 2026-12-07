import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot,
  Send,
  X,
  Sparkles,
  Copy,
  Check,
  Loader2,
  ArrowRight,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { coWriterApi, extractErrorMessage } from '../api/client';

const INITIAL_PROMPTS = [
  'Review my live resume score',
  'Rewrite my weak bullets with XYZ impact',
  'Write 3 ATS summaries for my profile',
  'Suggest missing high-demand skills',
];

function renderFormattedLine(line, idx) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <div key={idx} className={line.trim().startsWith('•') ? 'pl-2' : ''}>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={i} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </div>
  );
}

export default function AiAssistantWidget({
  profile,
  activeView,
  user,
  aiConfig,
  onNavigate,
  onOpenAiSettings,
  onToast,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: `Hi${user?.fullName ? ` ${user.fullName.split(' ')[0]}` : ''}! I'm your **RankFirst AI Career Assistant**.\nAsk me to audit your live resume, rewrite bullets using Google XYZ metrics, draft summaries, suggest role keywords, or guide you anywhere in the app.`,
      providerUsed: 'RankFirst Built-In ATS AI',
      quickPrompts: INITIAL_PROMPTS,
    },
  ]);

  const scrollRef = useRef(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const activeModeLabel =
    aiConfig?.provider === 'GEMINI' && aiConfig?.hasGemini
      ? 'Gemini 2.0'
      : aiConfig?.provider === 'OPENAI' && aiConfig?.hasOpenAi
      ? 'GPT-4o-mini'
      : 'Built-In Free AI';

  const sendMessage = async (textOverride) => {
    const query = (textOverride ?? input).trim();
    if (!query || loading) return;

    const userTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: query,
    };

    const nextMessages = [...messages, userTurn];
    setMessages(nextMessages);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await coWriterApi.assistantChat({
        message: query,
        activeView,
        profile,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          providerUsed: res.providerUsed,
          quickPrompts: res.quickPrompts || [],
          suggestedActionView: res.suggestedActionView,
          suggestedActionLabel: res.suggestedActionLabel,
        },
      ]);
    } catch (err) {
      const msg = extractErrorMessage(err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Unable to process that request right now (${msg}). Please try again.`,
          providerUsed: 'System',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (id, text) => {
    navigator.clipboard?.writeText(text.replace(/\*\*/g, ''));
    setCopiedId(id);
    onToast?.('Copied AI suggestion to clipboard', 'info');
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
  };

  const handleClear = () => {
    setMessages([
      {
        id: `reset-${Date.now()}`,
        role: 'assistant',
        text: 'Conversation cleared! Ask me anything about your resume, bullet quantification, skills, interview prep, or 1-page printing.',
        providerUsed: activeModeLabel,
        quickPrompts: INITIAL_PROMPTS,
      },
    ]);
  };

  const latestPrompts =
    [...messages].reverse().find((m) => m.role === 'assistant' && m.quickPrompts?.length)?.quickPrompts ||
    INITIAL_PROMPTS;

  return (
    <div className="print:hidden">
      <AnimatePresence>
        {!open && (
          <motion.button
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 12 }}
            type="button"
            onClick={() => setOpen(true)}
            className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 pl-3.5 pr-4 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 hover:from-indigo-500 hover:via-violet-500 hover:to-emerald-500 text-white shadow-2xl shadow-indigo-950/60 border border-white/20 transition group"
          >
            <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Bot className="w-4 h-4 text-white" />
            </span>
            <div className="text-left leading-tight">
              <div className="text-xs font-extrabold tracking-tight flex items-center gap-1">
                AI Assistant
                <Sparkles className="w-3 h-3 text-emerald-200" />
              </div>
              <div className="text-[10px] text-indigo-100/90 font-medium">{activeModeLabel}</div>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2rem)] sm:w-[410px] h-[560px] max-h-[84vh] rounded-3xl bg-[#0B1120]/95 backdrop-blur-2xl border border-indigo-400/30 shadow-2xl shadow-black/70 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-4 py-3.5 border-b border-white/10 bg-gradient-to-r from-indigo-950/80 via-slate-900 to-emerald-950/60 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center shrink-0 shadow-md">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate flex items-center gap-1.5">
                    RankFirst AI Assistant
                  </div>
                  <div className="text-[10px] text-emerald-300 font-mono truncate">{activeModeLabel}</div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAiSettings}
                  title="Switch AI Provider (Built-In / Gemini / OpenAI)"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear conversation"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Minimize Assistant"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Messages Thread */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed space-y-1 ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-br-sm'
                        : 'bg-slate-900/95 border border-white/10 text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    {msg.text.split('\n').map((line, i) => renderFormattedLine(line, i))}

                    {msg.role === 'assistant' && (
                      <div className="pt-1.5 mt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-500 font-mono">{msg.providerUsed}</span>
                        <div className="flex items-center gap-2">
                          {msg.suggestedActionView && msg.suggestedActionLabel && (
                            <button
                              type="button"
                              onClick={() => {
                                onNavigate?.(msg.suggestedActionView);
                                setOpen(false);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/30 text-[10px] font-bold text-indigo-200 transition"
                            >
                              {msg.suggestedActionLabel}
                              <ArrowRight className="w-2.5 h-2.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            className="inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-white transition"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-400" />
                                <span className="text-emerald-400">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex items-start">
                  <div className="rounded-2xl rounded-bl-sm bg-slate-900 border border-white/10 px-3.5 py-2.5 text-xs text-indigo-300 inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Analyzing your live profile &amp; ATS signals...
                  </div>
                </div>
              )}
            </div>

            {/* Quick Prompt Suggestions */}
            <div className="px-3 py-2 border-t border-white/5 bg-slate-950/60 flex gap-1.5 overflow-x-auto custom-scrollbar">
              {latestPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => sendMessage(prompt)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-indigo-600/30 border border-white/10 hover:border-indigo-400/40 text-[10px] font-medium text-slate-300 hover:text-white transition disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-3 border-t border-white/10 bg-slate-950/95 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask to audit resume, rewrite a bullet, or match a JD..."
                className="flex-1 bg-slate-900 border border-white/10 focus:outline-none focus:border-indigo-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white disabled:opacity-40 transition shrink-0"
                aria-label="Send message"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
