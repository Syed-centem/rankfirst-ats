import React, { useMemo, useState, useEffect } from 'react';
import { Check, X, Edit3, Sparkles } from 'lucide-react';

function computeWordDiff(oldText = '', newText = '') {
  const a = oldText.trim() ? oldText.trim().split(/\s+/) : [];
  const b = newText.trim() ? newText.trim().split(/\s+/) : [];
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = 1 + dp[i + 1][j + 1];
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const tokens = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      tokens.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ type: 'del', text: a[i] });
      i++;
    } else {
      tokens.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < a.length) tokens.push({ type: 'del', text: a[i++] });
  while (j < b.length) tokens.push({ type: 'add', text: b[j++] });
  return tokens;
}

export default function DiffViewer({ originalText, suggestedText, rationale, onAccept, onReject }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(suggestedText || '');

  useEffect(() => {
    setDraft(suggestedText || '');
    setEditing(false);
  }, [suggestedText]);

  const diffTokens = useMemo(() => computeWordDiff(originalText, draft), [originalText, draft]);

  return (
    <div className="rounded-xl border border-indigo-500/35 bg-[#090F1E] p-3 space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-indigo-300 text-[11px]">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          AI Diff Transparency · Word-Level Comparison
        </span>
        {rationale && <span className="text-[10px] text-slate-400">{rationale}</span>}
      </div>

      {/* Inline Red/Green Diff */}
      <div className="rounded-lg bg-slate-950/90 border border-white/10 p-2.5 leading-relaxed flex flex-wrap gap-x-1 gap-y-0.5">
        {diffTokens.map((tok, idx) => {
          if (tok.type === 'del') {
            return (
              <span key={idx} className="bg-rose-500/20 text-rose-300 line-through px-1 rounded">
                {tok.text}
              </span>
            );
          }
          if (tok.type === 'add') {
            const isMetric = tok.text.includes('[Insert') || tok.text.includes('Metric]');
            return (
              <span
                key={idx}
                className={`px-1 rounded font-semibold ${
                  isMetric ? 'bg-amber-500/25 text-amber-200 border border-amber-500/40' : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {tok.text}
              </span>
            );
          }
          return (
            <span key={idx} className="text-slate-300">
              {tok.text}
            </span>
          );
        })}
      </div>

      {editing && (
        <textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full bg-slate-900 border border-indigo-400/50 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
          placeholder="Customize suggestion (replace [Insert Metric] with your real number)..."
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] text-amber-300/90">
          Zero-Hallucination Rule: Replace any [Insert Metric] placeholder with your true numbers.
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-white/10 text-[11px] font-semibold"
          >
            <Edit3 className="w-3 h-3" /> {editing ? 'Preview Diff' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={onReject}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-[11px] font-semibold"
          >
            <X className="w-3 h-3" /> Reject
          </button>
          <button
            type="button"
            onClick={() => onAccept(draft)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold shadow"
          >
            <Check className="w-3 h-3" /> Accept Change
          </button>
        </div>
      </div>
    </div>
  );
}
