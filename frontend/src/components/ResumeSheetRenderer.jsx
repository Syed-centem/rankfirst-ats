import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { findTemplatePreset } from '../data/templatesRegistry';

export const DEFAULT_SECTION_TITLES = {
  SUMMARY: 'Professional Summary',
  TECHNICAL_SKILLS: 'Technical Skills',
  EXPERIENCE: 'Professional Experience',
  PROJECTS: 'Projects',
  EDUCATION: 'Education',
  CERTIFICATIONS: 'Certifications',
  ACHIEVEMENTS: 'Achievements & Hackathons',
  LANGUAGES: 'Languages',
};

function stripProto(url) {
  return (url || '').replace(/^https?:\/\/(www\.)?/, '');
}

export default function ResumeSheetRenderer({
  content,
  template,
  paperConfig,
  zoom = 100,
  densityMode = null,
  sheetId = 'printable-resume-sheet',
  enablePrintPortal = false,
}) {
  const [portalEl, setPortalEl] = useState(null);
  const screenBodyRef = useRef(null);
  const printBodyRef = useRef(null);

  useEffect(() => {
    if (!enablePrintPortal || typeof document === 'undefined') return;
    let el = document.getElementById('resume-print-portal');
    if (!el) {
      el = document.createElement('div');
      el.id = 'resume-print-portal';
      document.body.appendChild(el);
    }
    setPortalEl(el);
  }, [enablePrintPortal]);

  const preset = findTemplatePreset(template);
  const skeleton = preset?.skeleton || 1;
  const info = content?.personalInfo || {};
  const accent = template?.accentColor || preset?.accentColor || '#1E293B';
  const fontFamily = template?.fontFamily || preset?.fontFamily || 'Source Sans 3';

  let layout = {
    headerAlign: preset?.headerAlign || 'left',
    dividerStyle: preset?.dividerStyle || 'thin',
    tagStyle: preset?.tagStyle || 'inline',
    density: preset?.density || 'balanced',
  };
  try {
    if (template?.layoutConfigJson) {
      layout = { ...layout, ...JSON.parse(template.layoutConfigJson) };
    }
  } catch {
    // ignore malformed config
  }

  const autoFit = paperConfig?.autoFit !== false;
  const manualScale = paperConfig?.fitScale ?? 1.0;
  const pageMargin = paperConfig?.marginPx ?? (skeleton === 9 ? 34 : skeleton === 5 ? 22 : 28);
  const regionPreset = paperConfig?.regionPreset || 'INDIA';
  const customTitles = {
    ...DEFAULT_SECTION_TITLES,
    ...(paperConfig?.customSectionTitles || {}),
    ...(content?.customSectionTitles || {}),
  };

  const effectiveDensity = densityMode || layout.density;

  useLayoutEffect(() => {
    const el = screenBodyRef.current;
    if (!el) return;

    const applyVars = (s, g) => {
      el.style.setProperty('--rf-s', String(s));
      el.style.setProperty('--rf-g', String(g));
      if (printBodyRef.current) {
        printBodyRef.current.style.setProperty('--rf-s', String(s));
        printBodyRef.current.style.setProperty('--rf-g', String(g));
      }
    };

    if (!autoFit) {
      const g = manualScale >= 1 ? 1 + (manualScale - 1) * 1.4 : Math.max(0.55, manualScale);
      applyVars(manualScale, g);
      return;
    }

    const densityGapMult = effectiveDensity === 'compact' ? 0.85 : effectiveDensity === 'spacious' ? 1.15 : 1.0;
    const targetH = 1122 - (skeleton === 2 ? 0 : pageMargin * 2) - 8;

    applyVars(1.0, densityGapMult);
    const baseH = el.scrollHeight;
    if (!baseH || baseH < 100) return;

    if (baseH > targetH) {
      let lo = 0;
      let hi = 1;
      let bestS = 0.6;
      let bestG = 0.45 * densityGapMult;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const s = Number((0.58 + 0.42 * mid).toFixed(3));
        const g = Number(((0.42 + 0.58 * mid) * densityGapMult).toFixed(3));
        applyVars(s, g);
        if (el.scrollHeight <= targetH) {
          bestS = s;
          bestG = g;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      applyVars(bestS, bestG);
    } else if (baseH < targetH * 0.91) {
      let lo = 0;
      let hi = 1;
      let bestS = 1.0;
      let bestG = densityGapMult;
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        const s = Number((1.0 + 0.16 * mid).toFixed(3));
        const g = Number(((1.0 + 0.95 * mid) * densityGapMult).toFixed(3));
        applyVars(s, g);
        if (el.scrollHeight <= targetH * 0.96) {
          bestS = s;
          bestG = g;
          lo = mid;
        } else {
          hi = mid;
        }
      }
      applyVars(bestS, bestG);
    }
  }, [content, skeleton, fontFamily, accent, pageMargin, autoFit, manualScale, effectiveDensity, portalEl]);

  const order = content?.sectionOrder?.length
    ? content.sectionOrder
    : ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS', 'LANGUAGES'];

  const contactItems = [
    info.email,
    info.phone,
    info.location,
    stripProto(info.linkedinUrl),
    stripProto(info.githubUrl),
    regionPreset === 'INDIA' ? stripProto(info.leetcodeUrl) : null,
    stripProto(info.portfolioUrl),
  ].filter(Boolean);

  const sectionMarginStyle = { marginTop: 'calc(13px * var(--rf-g, 1))' };
  const itemSpacingStyle = { display: 'flex', flexDirection: 'column', gap: 'calc(7px * var(--rf-g, 1))' };

  const getHeadingStyle = (onDarkSidebar = false) => {
    if (onDarkSidebar) {
      return {
        color: '#FFFFFF',
        borderBottom: '1px solid rgba(255,255,255,0.28)',
      };
    }
    if (layout.dividerStyle === 'left-bar' || skeleton === 4) {
      return {
        color: accent,
        borderLeft: `3px solid ${accent}`,
        paddingLeft: '7px',
        backgroundColor: `${accent}0D`,
      };
    }
    if (layout.dividerStyle === 'double' || skeleton === 6) {
      return {
        color: accent,
        borderBottom: `2px double ${accent}`,
      };
    }
    if (layout.dividerStyle === 'minimal' || skeleton === 9) {
      return {
        color: accent,
        borderBottom: '1px solid #E2E8F0',
      };
    }
    if (layout.dividerStyle === 'thick') {
      return {
        color: accent,
        borderBottom: `2px solid ${accent}`,
      };
    }
    return {
      color: accent,
      borderBottom: `1.25px solid ${accent}`,
    };
  };

  const renderSectionContent = (key, opts = {}) => {
    const { inDarkSidebar = false, inSidebar = false } = opts;
    const isTimeline = skeleton === 7 && (key === 'EXPERIENCE' || key === 'PROJECTS');
    const bodyTextCls = inDarkSidebar ? 'text-white/90' : 'text-slate-700';
    const titleTextCls = inDarkSidebar ? 'text-white' : 'text-slate-900';
    const mutedTextCls = inDarkSidebar ? 'text-white/75' : 'text-slate-500';

    switch (key) {
      case 'SUMMARY':
        if (!content?.summaryText?.trim()) return null;
        return (
          <p className={`${inSidebar ? 'text-[0.94em]' : 'text-[1em]'} leading-[1.46] ${bodyTextCls}`}>
            {content.summaryText}
          </p>
        );

      case 'TECHNICAL_SKILLS':
        if (!content?.technicalSkills?.length) return null;
        if (skeleton === 8 && !inSidebar) {
          return (
            <div className="grid grid-cols-2 gap-1.5">
              {content.technicalSkills.map((grp, i) => (
                <div key={i} className="bg-slate-50 border border-slate-200 rounded px-2 py-1.5 text-[0.93em]">
                  <div className="font-bold text-slate-900 mb-0.5">{grp.category}</div>
                  <div className="text-slate-700 leading-snug">{(grp.skills || []).join(' · ')}</div>
                </div>
              ))}
            </div>
          );
        }
        if (layout.tagStyle === 'pills' || inSidebar) {
          return (
            <div className="space-y-1.5">
              {content.technicalSkills.map((grp, i) => (
                <div key={i}>
                  <div className={`text-[0.92em] font-bold mb-0.5 ${titleTextCls}`}>{grp.category}</div>
                  <div className="flex flex-wrap gap-1">
                    {(grp.skills || []).map((sk, si) => (
                      <span
                        key={si}
                        className={`px-1.5 py-0.5 rounded text-[0.86em] font-medium ${
                          inDarkSidebar
                            ? 'bg-white/15 text-white border border-white/20'
                            : 'bg-slate-100 text-slate-800 border border-slate-200/90'
                        }`}
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          );
        }
        return (
          <div className="space-y-0.5">
            {content.technicalSkills.map((grp, i) => (
              <div key={i} className="text-[1em] leading-snug text-slate-700">
                <span className="font-bold text-slate-900">{grp.category}: </span>
                <span>{(grp.skills || []).join(', ')}</span>
              </div>
            ))}
          </div>
        );

      case 'EXPERIENCE':
        if (!content?.experience?.length) return null;
        return (
          <div className={isTimeline ? 'pl-3.5 border-l-2' : ''} style={{ ...itemSpacingStyle, ...(isTimeline ? { borderColor: accent } : {}) }}>
            {content.experience.map((exp, i) => {
              const dateRange = [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' – ');
              const rightMeta = [exp.location, dateRange].filter(Boolean).join(' | ');
              return (
                <div key={i} className="relative">
                  {isTimeline && (
                    <span
                      className="w-2.5 h-2.5 rounded-full absolute -left-[20px] top-1 border-2 border-white shadow-sm"
                      style={{ backgroundColor: accent }}
                    />
                  )}
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className={`text-[1.03em] font-bold ${titleTextCls}`}>
                      {exp.title}
                      {exp.company && <span className={`font-semibold ${mutedTextCls}`}> — {exp.company}</span>}
                    </div>
                    {rightMeta && <div className={`text-[0.89em] italic ${mutedTextCls}`}>{rightMeta}</div>}
                  </div>
                  <ul className={`mt-0.5 space-y-0.5 list-disc pl-4 text-[0.97em] leading-[1.42] ${bodyTextCls}`}>
                    {(exp.bullets || []).filter(Boolean).map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        );

      case 'PROJECTS':
        if (!content?.projects?.length) return null;
        return (
          <div className={isTimeline ? 'pl-3.5 border-l-2' : ''} style={{ ...itemSpacingStyle, ...(isTimeline ? { borderColor: accent } : {}) }}>
            {content.projects.map((proj, i) => (
              <div key={i} className="relative">
                {isTimeline && (
                  <span
                    className="w-2.5 h-2.5 rounded-full absolute -left-[20px] top-1 border-2 border-white shadow-sm"
                    style={{ backgroundColor: accent }}
                  />
                )}
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className={`text-[1.03em] font-bold ${titleTextCls}`}>
                    {proj.name}
                    {proj.roleOrTechStack && (
                      <span className={`font-normal italic ${mutedTextCls}`}> | {proj.roleOrTechStack}</span>
                    )}
                    {proj.link?.trim() && (
                      <span className="font-normal text-[0.89em] text-indigo-700 ml-1.5">
                        ({stripProto(proj.link)})
                      </span>
                    )}
                  </div>
                  {proj.duration?.trim() && (
                    <span className={`text-[0.89em] italic shrink-0 ${mutedTextCls}`}>{proj.duration}</span>
                  )}
                </div>
                <ul className={`mt-0.5 space-y-0.5 list-disc pl-4 text-[0.97em] leading-[1.42] ${bodyTextCls}`}>
                  {(proj.bullets || []).filter(Boolean).map((b, bi) => (
                    <li key={bi}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        );

      case 'EDUCATION':
        if (!content?.education?.length) return null;
        return (
          <div style={itemSpacingStyle}>
            {content.education.map((ed, i) => {
              const yearRange =
                ed.startDate && ed.endDate ? `${ed.startDate}–${ed.endDate}` : ed.endDate || ed.startDate || '';
              const meta = [yearRange, ed.gpaOrScore].filter(Boolean).join(' | ');
              return (
                <div key={i} className={`flex flex-wrap items-baseline justify-between gap-1.5 ${inSidebar ? 'text-[0.94em]' : 'text-[0.99em]'}`}>
                  <div>
                    <span className={`font-bold ${titleTextCls}`}>
                      {ed.degree}
                      {ed.fieldOfStudy ? ` in ${ed.fieldOfStudy}` : ''}
                    </span>
                    {ed.institution && <span className={bodyTextCls}> — {ed.institution}</span>}
                  </div>
                  {meta && <div className={`text-[0.9em] ${mutedTextCls}`}>{meta}</div>}
                </div>
              );
            })}
          </div>
        );

      case 'CERTIFICATIONS':
        if (!content?.certifications?.length) return null;
        return (
          <ul className={`space-y-0.5 list-disc pl-4 ${inSidebar ? 'text-[0.92em]' : 'text-[0.97em]'} ${bodyTextCls}`}>
            {content.certifications.map((c, i) => (
              <li key={i}>
                <span className={`font-semibold ${titleTextCls}`}>{c.name}</span>
                {c.issuer ? ` — ${c.issuer}` : ''}
                {c.date?.trim() ? ` (${c.date})` : ''}
              </li>
            ))}
          </ul>
        );

      case 'ACHIEVEMENTS':
        if (!content?.achievements?.length) return null;
        return (
          <ul className={`space-y-0.5 list-disc pl-4 text-[0.97em] ${bodyTextCls}`}>
            {content.achievements.filter(Boolean).map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        );

      case 'LANGUAGES':
        if (!content?.languages?.length) return null;
        return (
          <div className={`${inSidebar ? 'text-[0.92em]' : 'text-[0.97em]'} ${bodyTextCls}`}>
            {content.languages.filter(Boolean).join('  •  ')}
          </div>
        );

      default:
        return null;
    }
  };

  const renderSection = (key, opts = {}) => {
    const inner = renderSectionContent(key, opts);
    if (!inner) return null;
    const title = customTitles[key] || DEFAULT_SECTION_TITLES[key] || key;

    if (skeleton === 9 && !opts.inSidebar) {
      return (
        <section key={key} style={{ marginTop: 'calc(14px * var(--rf-g, 1))', paddingTop: 'calc(10px * var(--rf-g, 1))' }} className="border-t border-slate-200 grid grid-cols-12 gap-3 items-start">
          <div className="col-span-3 text-[0.9em] font-bold uppercase tracking-[0.12em] pt-0.5" style={{ color: accent }}>
            {title}
          </div>
          <div className="col-span-9">{inner}</div>
        </section>
      );
    }

    return (
      <section key={key} style={sectionMarginStyle}>
        <h2
          className={`text-[0.98em] font-bold uppercase tracking-wider pb-0.5 mb-1.5 ${
            skeleton === 6 ? 'text-center font-serif' : ''
          }`}
          style={getHeadingStyle(opts.inDarkSidebar)}
        >
          {title}
        </h2>
        {inner}
      </section>
    );
  };

  const sidebarKeys = new Set(['TECHNICAL_SKILLS', 'EDUCATION', 'CERTIFICATIONS', 'LANGUAGES']);
  const mainOrder = order.filter((k) => !sidebarKeys.has(k));
  const sideOrder = order.filter((k) => sidebarKeys.has(k));

  const renderSheetNode = (forPrint = false) => (
    <div
      id={forPrint ? undefined : sheetId}
      className="resume-sheet-paper bg-white text-slate-900 mx-auto shadow-[0_28px_70px_-15px_rgba(0,0,0,0.9)] ring-1 ring-white/20 rounded-sm w-[794px] relative"
      style={{
        fontFamily: `"${fontFamily}", "Inter", sans-serif`,
        zoom: forPrint ? 1 : zoom / 100,
        padding: skeleton === 2 ? 0 : `${pageMargin}px`,
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {!forPrint && (
        <div
          className="pointer-events-none absolute left-0 right-0 border-b border-dashed border-rose-400/55 print:hidden z-10"
          style={{ top: '1122px' }}
          title="Exact A4 Page 1 Bottom Boundary"
        >
          <span className="absolute right-2 -top-4 px-1.5 py-0.5 rounded bg-rose-500/90 text-white text-[8px] font-mono font-bold shadow">
            A4 Page 1 End
          </span>
        </div>
      )}

      {/* CSS-variable scaled inner sheet — zero horizontal shrink, zero clipping */}
      <div
        ref={forPrint ? printBodyRef : screenBodyRef}
        style={{
          fontSize: 'calc(10.7px * var(--rf-s, 1))',
        }}
      >
        {skeleton === 2 ? (
          <div className="grid grid-cols-12" style={{ minHeight: forPrint ? '297mm' : undefined, margin: 0 }}>
            <aside className="col-span-4 text-white p-5 space-y-3" style={{ backgroundColor: accent }}>
              <div className="pb-3 border-b border-white/25">
                <h1 className="text-[1.9em] font-bold tracking-tight leading-tight text-white">
                  {info.fullName || 'Candidate Name'}
                </h1>
                {info.headline && <p className="text-[0.98em] text-white/85 font-medium mt-1">{info.headline}</p>}
                {contactItems.length > 0 && (
                  <div className="mt-2.5 space-y-1 text-[0.89em] text-white/85 break-words">
                    {contactItems.map((item, idx) => (
                      <div key={idx}>{item}</div>
                    ))}
                  </div>
                )}
              </div>
              {sideOrder.map((sec) => renderSection(sec, { inSidebar: true, inDarkSidebar: true }))}
            </aside>
            <main className="col-span-8 bg-white" style={{ padding: `${pageMargin}px` }}>
              {mainOrder.map((sec) => renderSection(sec))}
            </main>
          </div>
        ) : (
          <>
            {skeleton === 4 ? (
              <header className="rounded-lg p-4 text-white mb-2" style={{ backgroundColor: accent }}>
                <h1 className="text-[2.15em] font-bold tracking-tight leading-tight">{info.fullName || 'Candidate Name'}</h1>
                {info.headline && <p className="text-[1.08em] font-medium text-white/90 mt-0.5">{info.headline}</p>}
                {contactItems.length > 0 && (
                  <p className="text-[0.93em] text-white/85 mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
                    {contactItems.map((item, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <span className="opacity-50">|</span>}
                        <span>{item}</span>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </header>
            ) : (
              <header
                className={`${skeleton === 6 ? 'text-center' : layout.headerAlign === 'center' ? 'text-center' : 'text-left'} ${
                  skeleton === 9
                    ? 'pb-3.5'
                    : skeleton === 6
                    ? 'pb-3 border-b-4 border-double'
                    : skeleton === 5
                    ? 'pb-2 border-b'
                    : 'pb-2.5 border-b-2'
                }`}
                style={{ borderColor: skeleton === 9 ? '#E2E8F0' : accent }}
              >
                {skeleton === 10 && (
                  <div className="text-[0.84em] font-bold uppercase tracking-[0.22em] mb-1" style={{ color: accent }}>
                    CURRICULUM VITAE · ACADEMIC &amp; RESEARCH DOSSIER
                  </div>
                )}
                <h1
                  className={`font-bold tracking-tight leading-tight ${
                    skeleton === 6 || skeleton === 10
                      ? 'font-serif text-[2.15em]'
                      : skeleton === 9
                      ? 'tracking-[0.08em] uppercase text-[1.95em]'
                      : 'text-[2.15em]'
                  }`}
                  style={{ color: accent }}
                >
                  {info.fullName || 'Candidate Name'}
                </h1>
                {info.headline && <p className="text-[1.08em] font-semibold text-slate-600 mt-0.5">{info.headline}</p>}
                {contactItems.length > 0 && (
                  <p
                    className="text-[0.93em] text-slate-600 mt-1 flex flex-wrap gap-x-2 gap-y-0.5"
                    style={{ justifyContent: skeleton === 6 || layout.headerAlign === 'center' ? 'center' : 'flex-start' }}
                  >
                    {contactItems.map((item, idx) => (
                      <React.Fragment key={idx}>
                        {idx > 0 && <span className="text-slate-300">|</span>}
                        <span>{item}</span>
                      </React.Fragment>
                    ))}
                  </p>
                )}
              </header>
            )}

            {skeleton === 3 ? (
              <div className="grid grid-cols-12 gap-4 pt-2">
                <div className="col-span-8">{mainOrder.map((sec) => renderSection(sec))}</div>
                <aside
                  className="col-span-4 bg-slate-50 border-l-2 rounded-r-lg p-3 space-y-2"
                  style={{ borderColor: accent }}
                >
                  {sideOrder.map((sec) => renderSection(sec, { inSidebar: true }))}
                </aside>
              </div>
            ) : skeleton === 5 ? (
              <div>
                {order
                  .filter((s) => s !== 'CERTIFICATIONS' && s !== 'ACHIEVEMENTS' && s !== 'LANGUAGES')
                  .map((sec) => renderSection(sec))}
                <div className="grid grid-cols-2 gap-4">
                  <div>{order.includes('CERTIFICATIONS') && renderSection('CERTIFICATIONS')}</div>
                  <div>
                    {order.includes('ACHIEVEMENTS') && renderSection('ACHIEVEMENTS')}
                    {order.includes('LANGUAGES') && renderSection('LANGUAGES')}
                  </div>
                </div>
              </div>
            ) : (
              <div>{order.map((sec) => renderSection(sec))}</div>
            )}
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {renderSheetNode(false)}
      {enablePrintPortal && portalEl ? createPortal(renderSheetNode(true), portalEl) : null}
    </>
  );
}
