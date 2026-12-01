import React from 'react';
import { motion } from 'framer-motion';

export default function ScoreGauge({ score = 0, size = 104, label = 'ATS Score', tier }) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 85 ? '#10B981' : clamped >= 68 ? '#F59E0B' : '#EF4444';

  const glowColor =
    clamped >= 85
      ? 'rgba(16, 185, 129, 0.35)'
      : clamped >= 68
      ? 'rgba(245, 158, 11, 0.3)'
      : 'rgba(239, 68, 68, 0.3)';

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" style={{ filter: `drop-shadow(0 0 10px ${glowColor})` }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-2xl font-extrabold text-white leading-none">{clamped}</span>
          <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mt-0.5">/ 100</span>
        </div>
      </div>
      {label && <span className="text-[11px] font-semibold text-slate-300">{label}</span>}
      {tier && (
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
            clamped >= 85
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
              : clamped >= 68
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
              : 'bg-red-500/15 text-red-400 border-red-500/35'
          }`}
        >
          {tier}
        </span>
      )}
    </div>
  );
}
