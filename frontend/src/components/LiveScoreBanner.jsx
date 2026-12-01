import React, { useMemo } from 'react';
import { CheckCircle2, AlertTriangle, Sparkles, ArrowRight } from 'lucide-react';

export default function LiveScoreBanner({ profile, template, onQuickFix }) {
  const analysis = useMemo(() => {
    const info = profile?.personalInfo || {};
    const allBullets = [
      ...(profile?.experience || []).flatMap((e) => e.bullets || []),
      ...(profile?.projects || []).flatMap((p) => p.bullets || []),
    ].filter(Boolean);

    const metricRegex = /(\d+%|\d+x|\$\d+|₹\d+|\d+\s*(ms|s|users|requests|rps|records|k\+|students|teams))/i;
    const quantifiedCount = allBullets.filter((b) => metricRegex.test(b)).length;
    const contentImpact = Math.min(100, Math.round(40 + Math.min(1, quantifiedCount / Math.max(1, allBullets.length)) * 45 + (profile?.summaryText?.length >= 80 ? 15 : 0)));

    const totalSkills = (profile?.technicalSkills || []).reduce((acc, g) => acc + (g.skills?.length || 0), 0);
    const keywordOptimization = Math.min(100, Math.round(35 + Math.min(15, totalSkills) * 3.5 + (info.headline ? 12 : 0)));

    const isTwoCol = template?.layoutType === 'Two-Column Modern';
    const atsSafety = Math.min(100, (info.email && info.phone ? 70 : 40) + (isTwoCol ? 20 : 30));

    let compPts = 0;
    if (info.fullName && info.email && info.phone) compPts += 25;
    if (profile?.summaryText?.trim()) compPts += 20;
    if (totalSkills >= 5) compPts += 20;
    if ((profile?.projects?.length || 0) + (profile?.experience?.length || 0) >= 1) compPts += 20;
    if ((profile?.education?.length || 0) >= 1) compPts += 15;

    const overall = Math.round(contentImpact * 0.3 + keywordOptimization * 0.25 + atsSafety * 0.25 + compPts * 0.2);

    const fixes = [];
    if (!profile?.summaryText || profile.summaryText.length < 70) {
      fixes.push({ id: 'summary', label: 'Generate AI Summary', action: 'OPEN_SUMMARY_WIZARD' });
    }
    if (allBullets.length > 0 && quantifiedCount < Math.ceil(allBullets.length / 2)) {
      fixes.push({ id: 'metrics', label: 'Add [Insert Metric] Impact to Bullets', action: 'JUMP_EXPERIENCE' });
    }
    if (totalSkills < 8) {
      fixes.push({ id: 'skills', label: 'Suggest Missing Tech Skills', action: 'OPEN_SKILL_SUGGEST' });
    }
    if (!info.linkedinUrl || !info.githubUrl) {
      fixes.push({ id: 'links', label: 'Add LinkedIn & GitHub Proof', action: 'JUMP_CONTACT' });
    }

    return {
      overall,
      factors: [
        { name: 'Content Impact', score: contentImpact },
        { name: 'Keywords', score: keywordOptimization },
        { name: 'ATS Safety', score: atsSafety },
        { name: 'Completeness', score: compPts },
      ],
      fixes: fixes.slice(0, 3),
    };
  }, [profile, template]);

  const gradeColor =
    analysis.overall >= 85 ? 'text-emerald-400' : analysis.overall >= 70 ? 'text-amber-300' : 'text-rose-400';

  return (
    <div className="studio-panel rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 border border-white/10 flex flex-col items-center justify-center">
            <span className={`text-lg font-extrabold leading-none ${gradeColor}`}>{analysis.overall}</span>
            <span className="text-[9px] text-slate-400 font-mono">/100</span>
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              Live Multi-Factor Resume Score
              {analysis.overall >= 85 ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              )}
            </div>
            <p className="text-[11px] text-slate-400">Updates automatically on every keystroke across 4 ATS pillars.</p>
          </div>
        </div>

        {/* 1-Click Fix Pills */}
        {analysis.fixes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {analysis.fixes.map((fix) => (
              <button
                key={fix.id}
                type="button"
                onClick={() => onQuickFix?.(fix.action)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-400/35 text-indigo-200 text-[11px] font-semibold transition"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                {fix.label}
                <ArrowRight className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4 Mini Progress Bars */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {analysis.factors.map((f) => (
          <div key={f.name} className="bg-slate-900/80 border border-white/5 rounded-xl px-2.5 py-2">
            <div className="flex justify-between text-[10px] mb-1">
              <span className="text-slate-400 font-medium">{f.name}</span>
              <span className="font-mono font-bold text-white">{f.score}%</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  f.score >= 85 ? 'bg-emerald-500' : f.score >= 65 ? 'bg-indigo-500' : 'bg-amber-500'
                }`}
                style={{ width: `${f.score}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
