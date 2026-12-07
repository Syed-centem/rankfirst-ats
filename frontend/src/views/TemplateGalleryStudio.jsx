import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, CheckCircle2, Sparkles, LayoutGrid, Palette, Columns, AlignJustify, ShieldCheck } from 'lucide-react';
import LivePaperCanvas from '../components/LivePaperCanvas';
import { profileToTailoredContent } from '../data/defaultProfile';
import { TEMPLATES_REGISTRY, CAREER_CATEGORIES } from '../data/templatesRegistry';

const ACCENT_SWATCHES = [
  { name: 'Pattern Default', hex: null },
  { name: 'Obsidian', hex: '#1E293B' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Emerald', hex: '#047857' },
  { name: 'Royal Blue', hex: '#1D4ED8' },
  { name: 'Teal', hex: '#0F766E' },
  { name: 'Burgundy', hex: '#881337' },
];

const LAYOUT_FILTERS = ['All', 'Single-Column (Max ATS)', 'Two-Column Modern'];

function MiniTemplateThumbnail({ tpl, previewColor, userName, userHeadline, active }) {
  const sk = tpl.skeleton || 1;
  const displayName = userName || 'Your Name';
  const displaySub = userHeadline || tpl.shortCategory || 'ATS Resume';

  return (
    <div
      className="bg-white rounded-lg p-2 mb-2.5 h-28 overflow-hidden shadow-md border border-slate-200/90 relative text-slate-800 select-none"
      style={{ fontFamily: `"${tpl.fontFamily}", "Inter", sans-serif` }}
    >
      {sk === 4 && (
        <div className="space-y-1">
          <div className="rounded px-1.5 py-1 mb-1" style={{ backgroundColor: previewColor }}>
            <div className="text-[7px] font-bold text-white truncate">{displayName}</div>
            <div className="text-[5px] text-white/80 truncate">{displaySub}</div>
          </div>
          <div className="pl-1 border-l-2 h-1.5 w-2/5 rounded-r-sm" style={{ borderColor: previewColor, backgroundColor: `${previewColor}18` }} />
          <div className="h-1 w-full bg-slate-200 rounded-sm" />
          <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
          <div className="pl-1 border-l-2 h-1.5 w-1/3 rounded-r-sm mt-1" style={{ borderColor: previewColor, backgroundColor: `${previewColor}18` }} />
          <div className="h-1 w-4/5 bg-slate-100 rounded-sm" />
        </div>
      )}

      {sk === 2 && (
        <div className="grid grid-cols-12 gap-1.5 h-full">
          <div className="col-span-4 rounded-sm p-1 text-white space-y-1" style={{ backgroundColor: previewColor }}>
            <div className="text-[6px] font-bold leading-tight truncate">{displayName.split(' ')[0]}</div>
            <div className="h-0.5 w-full bg-white/40" />
            <div className="h-1 w-4/5 bg-white/65 rounded-sm" />
            <div className="h-1 w-3/4 bg-white/50 rounded-sm" />
            <div className="flex flex-wrap gap-0.5 pt-0.5">
              <div className="h-1.5 w-4 bg-white/30 rounded-sm" />
              <div className="h-1.5 w-5 bg-white/30 rounded-sm" />
            </div>
          </div>
          <div className="col-span-8 space-y-1 pt-0.5">
            <div className="h-1.5 w-3/4 rounded-sm" style={{ backgroundColor: previewColor }} />
            <div className="h-1 w-full bg-slate-200 rounded-sm" />
            <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
            <div className="h-1.5 w-1/2 rounded-sm mt-1" style={{ backgroundColor: previewColor }} />
            <div className="h-1 w-4/5 bg-slate-100 rounded-sm" />
            <div className="h-1 w-full bg-slate-200 rounded-sm" />
          </div>
        </div>
      )}

      {sk === 3 && (
        <div className="grid grid-cols-12 gap-1.5 h-full">
          <div className="col-span-8 space-y-1 pt-0.5">
            <div className="text-[7px] font-bold truncate" style={{ color: previewColor }}>{displayName}</div>
            <div className="h-0.5 w-full mb-1" style={{ backgroundColor: previewColor }} />
            <div className="h-1 w-full bg-slate-200 rounded-sm" />
            <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
            <div className="h-1 w-4/5 bg-slate-100 rounded-sm" />
            <div className="h-1 w-full bg-slate-200 rounded-sm" />
          </div>
          <div className="col-span-4 rounded-sm p-1 bg-slate-100 border-l-2 space-y-1" style={{ borderColor: previewColor }}>
            <div className="h-1 w-4/5 rounded-sm" style={{ backgroundColor: previewColor }} />
            <div className="h-1 w-full bg-slate-300 rounded-sm" />
            <div className="h-1 w-3/4 bg-slate-300 rounded-sm" />
            <div className="h-1 w-4/5 bg-slate-300 rounded-sm" />
          </div>
        </div>
      )}

      {sk === 7 && (
        <div className="space-y-1">
          <div className="text-[7px] font-bold truncate" style={{ color: previewColor }}>{displayName}</div>
          <div className="pl-2 border-l-2 space-y-1.5 mt-1 relative" style={{ borderColor: previewColor }}>
            <div className="relative">
              <span className="w-1.5 h-1.5 rounded-full absolute -left-[11px] top-0" style={{ backgroundColor: previewColor }} />
              <div className="h-1 w-1/2 rounded-sm mb-0.5" style={{ backgroundColor: previewColor }} />
              <div className="h-1 w-full bg-slate-200 rounded-sm" />
            </div>
            <div className="relative">
              <span className="w-1.5 h-1.5 rounded-full absolute -left-[11px] top-0" style={{ backgroundColor: previewColor }} />
              <div className="h-1 w-2/3 rounded-sm mb-0.5" style={{ backgroundColor: previewColor }} />
              <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
            </div>
          </div>
        </div>
      )}

      {sk === 9 && (
        <div className="space-y-1.5">
          <div className="text-[7px] font-bold uppercase tracking-widest truncate" style={{ color: previewColor }}>
            {displayName}
          </div>
          <div className="border-t border-slate-200 pt-1 grid grid-cols-12 gap-1">
            <div className="col-span-3 h-1 rounded-sm" style={{ backgroundColor: previewColor }} />
            <div className="col-span-9 space-y-0.5">
              <div className="h-1 w-full bg-slate-200 rounded-sm" />
              <div className="h-1 w-4/5 bg-slate-200 rounded-sm" />
            </div>
          </div>
          <div className="border-t border-slate-200 pt-1 grid grid-cols-12 gap-1">
            <div className="col-span-3 h-1 rounded-sm" style={{ backgroundColor: previewColor }} />
            <div className="col-span-9 space-y-0.5">
              <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
              <div className="h-1 w-3/4 bg-slate-100 rounded-sm" />
            </div>
          </div>
        </div>
      )}

      {![2, 3, 4, 7, 9].includes(sk) && (
        <div className="space-y-1">
          {sk === 10 && (
            <div className="text-[4.5px] font-bold uppercase tracking-widest" style={{ color: previewColor }}>
              CURRICULUM VITAE
            </div>
          )}
          <div
            className={`text-[7.5px] font-bold truncate ${sk === 6 ? 'text-center font-serif' : ''}`}
            style={{ color: previewColor }}
          >
            {displayName}
          </div>
          <div className={`text-[5px] text-slate-400 truncate ${sk === 6 ? 'text-center' : ''}`}>
            {displaySub}
          </div>
          <div
            className="w-full my-1"
            style={{
              borderBottom: sk === 6 ? `2px double ${previewColor}` : `1.5px solid ${previewColor}`,
            }}
          />
          {sk === 8 && (
            <div className="grid grid-cols-3 gap-1 pb-1">
              <div className="h-2 rounded bg-slate-100 border border-slate-200" />
              <div className="h-2 rounded bg-slate-100 border border-slate-200" />
              <div className="h-2 rounded bg-slate-100 border border-slate-200" />
            </div>
          )}
          <div className="space-y-1">
            <div className="h-1 w-2/5 rounded-sm" style={{ backgroundColor: previewColor }} />
            <div className="h-1 w-full bg-slate-200 rounded-sm" />
            <div className="h-1 w-5/6 bg-slate-200 rounded-sm" />
            {sk === 5 ? (
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <div className="h-1.5 bg-slate-100 rounded-sm" />
                <div className="h-1.5 bg-slate-100 rounded-sm" />
              </div>
            ) : (
              <>
                <div className="h-1 w-2/5 rounded-sm mt-1" style={{ backgroundColor: previewColor }} />
                <div className="h-1 w-11/12 bg-slate-100 rounded-sm" />
              </>
            )}
          </div>
        </div>
      )}

      <span className="absolute bottom-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-bold shadow">
        {active ? 'Active' : 'Apply'}
      </span>
    </div>
  );
}

export default function TemplateGalleryStudio({
  templates,
  selectedTemplate,
  onSelectTemplate,
  profile,
  onToast,
  paperConfig,
  onPaperConfigChange,
}) {
  const [category, setCategory] = useState('All (100+)');
  const [layoutFilter, setLayoutFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [customAccent, setCustomAccent] = useState(null);

  const mergedTemplates = useMemo(() => {
    const dbByCode = new Map((templates || []).map((t) => [t.templateCode, t]));
    return TEMPLATES_REGISTRY.map((preset) => {
      const dbMatch = dbByCode.get(preset.templateCode);
      return {
        ...preset,
        id: dbMatch?.id || preset.id,
        atsScoreGuarantee: preset.atsCompatibilityScore,
        isFeatured: preset.skeleton === 1 || preset.skeleton === 4 || preset.templateCode === 'TPL-01',
      };
    });
  }, [templates]);

  const filtered = useMemo(() => {
    return mergedTemplates.filter((t) => {
      const catOk = category === 'All (100+)' || t.category === category;
      const layoutOk = layoutFilter === 'All' || t.layoutType === layoutFilter;
      const q = search.trim().toLowerCase();
      const qOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.templateCode.toLowerCase().includes(q) ||
        t.fontFamily.toLowerCase().includes(q) ||
        t.skeletonName.toLowerCase().includes(q) ||
        t.recommendedFor.toLowerCase().includes(q);
      return catOk && layoutOk && qOk;
    });
  }, [mergedTemplates, category, layoutFilter, search]);

  const effectiveTemplate = useMemo(() => {
    const base = selectedTemplate
      ? mergedTemplates.find((m) => m.templateCode === selectedTemplate.templateCode) || selectedTemplate
      : mergedTemplates[0];
    return customAccent ? { ...base, accentColor: customAccent } : base;
  }, [selectedTemplate, mergedTemplates, customAccent]);

  const liveContent = profileToTailoredContent(profile);
  const userName = profile?.personalInfo?.fullName;
  const userHeadline = profile?.personalInfo?.headline || profile?.targetRole;

  return (
    <div className="grid xl:grid-cols-12 gap-5 items-start">
      {/* Left: 100+ Modular Composable Template Gallery */}
      <div className="xl:col-span-6 space-y-4">
        <div className="studio-panel rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <LayoutGrid className="w-4 h-4 text-indigo-400" />
                100 Recruiter-Tested ATS Templates · 10 Layout Skeletons
              </h2>
              <p className="text-xs text-slate-400">
                Decoupled JSON schema lets you switch across all 100 templates losslessly with live preview & ATS safety badges.
              </p>
            </div>
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
              {filtered.length} / {mergedTemplates.length} Templates
            </span>
          </div>

          <div className="grid sm:grid-cols-12 gap-2">
            <div className="relative sm:col-span-7">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search template (TPL-04, FAANG, Sidebar, Nit)..."
                className="w-full bg-slate-900 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="sm:col-span-5 flex gap-1 bg-slate-900 border border-white/10 rounded-xl p-1">
              {LAYOUT_FILTERS.map((lf) => (
                <button
                  key={lf}
                  type="button"
                  onClick={() => setLayoutFilter(lf)}
                  className={`flex-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition truncate ${
                    layoutFilter === lf
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title={lf}
                >
                  {lf === 'All' ? 'All Layouts' : lf.startsWith('Single') ? '1-Col ATS' : '2-Col Modern'}
                </button>
              ))}
            </div>
          </div>

          {/* Live Accent Color Override Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
              <Palette className="w-3.5 h-3.5 text-indigo-400" /> Accent:
            </span>
            {ACCENT_SWATCHES.map((sw) => {
              const active = customAccent === sw.hex;
              return (
                <button
                  key={sw.name}
                  type="button"
                  onClick={() => setCustomAccent(sw.hex)}
                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1.5 border transition ${
                    active ? 'border-indigo-400 bg-indigo-500/20 text-white' : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                  }`}
                >
                  {sw.hex && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: sw.hex }} />}
                  {sw.name}
                </button>
              );
            })}
          </div>

          {/* 6 Role Category Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {CAREER_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                  category === cat
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-white/5'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid of Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[calc(100vh-22rem)] overflow-y-auto custom-scrollbar pr-1">
          {filtered.map((tpl) => {
            const active = effectiveTemplate?.templateCode === tpl.templateCode;
            const previewColor = customAccent || tpl.accentColor;
            const badgeTone = tpl.atsBadge.startsWith('A+')
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : tpl.atsBadge.startsWith('A ')
              ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
              : 'bg-amber-500/15 text-amber-300 border-amber-500/30';

            return (
              <motion.button
                key={tpl.templateCode}
                whileHover={{ y: -3 }}
                onClick={() => {
                  onSelectTemplate(tpl);
                  onToast?.(`Applied ${tpl.templateCode} · ${tpl.name} (${tpl.skeletonName})`, 'success');
                }}
                className={`group text-left rounded-2xl p-3 transition border ${
                  active
                    ? 'bg-indigo-950/60 border-indigo-400 ring-2 ring-indigo-500/35 shadow-lg shadow-indigo-500/15'
                    : 'bg-[#0D1322]/90 border-white/10 hover:border-indigo-400/50 hover:bg-[#11192D]'
                }`}
              >
                <MiniTemplateThumbnail
                  tpl={tpl}
                  previewColor={previewColor}
                  userName={userName}
                  userHeadline={userHeadline}
                  active={active}
                />

                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-bold text-indigo-300">{tpl.templateCode}</span>
                  <span className="font-mono text-[10px] text-emerald-400 inline-flex items-center gap-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5" />
                    {tpl.atsCompatibilityScore}%
                  </span>
                </div>
                <div className="text-xs font-bold text-white truncate mt-0.5">{tpl.name}</div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {tpl.skeletonName} · {tpl.fontFamily}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className={`inline-flex items-center gap-1 text-[9px] font-semibold border px-1.5 py-0.5 rounded truncate ${badgeTone}`}>
                    <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                    {tpl.atsBadge}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Right: Live Split-Screen Paper Canvas & 5-Format Exporter */}
      <div className="xl:col-span-6 xl:sticky xl:top-20 h-[calc(100vh-7rem)]">
        <LivePaperCanvas
          content={liveContent}
          template={effectiveTemplate}
          onToast={onToast}
          paperConfig={paperConfig}
          onPaperConfigChange={onPaperConfigChange}
        />
      </div>
    </div>
  );
}
