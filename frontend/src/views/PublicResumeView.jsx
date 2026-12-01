import React, { useEffect, useState } from 'react';
import { Download, Eye, Loader2, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { shareApi, extractErrorMessage } from '../api/client';
import { findTemplatePreset } from '../data/templatesRegistry';

export default function PublicResumeView({ slug, onExitPublic }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    shareApi
      .getPublic(slug)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((e) => {
        if (active) setError(extractErrorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await shareApi.downloadPublicPdf(slug);
      setData((d) => (d ? { ...d, downloadCount: (d.downloadCount || 0) + 1 } : d));
    } catch {
      // ignore error
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070B14] text-white flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
          Loading verified live resume...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#070B14] text-white flex flex-col items-center justify-center p-6 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-400" />
        <h1 className="text-xl font-bold">Resume Link Unavailable</h1>
        <p className="text-sm text-slate-400 max-w-md">{error || 'This shareable resume link could not be found or was revoked.'}</p>
        <button
          onClick={onExitPublic}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" /> Open RankFirst Builder
        </button>
      </div>
    );
  }

  const content = data.content || {};
  const info = content.personalInfo || {};
  const preset = findTemplatePreset(data.templateCode);
  let accent = preset.accentColor;
  try {
    if (data.templateConfigJson) {
      const parsed = JSON.parse(data.templateConfigJson);
      if (parsed.accentColor) accent = parsed.accentColor;
    }
  } catch {}

  const contactItems = [
    info.email,
    info.phone,
    info.location,
    info.linkedinUrl?.replace(/^https?:\/\/(www\.)?/, ''),
    info.githubUrl?.replace(/^https?:\/\/(www\.)?/, ''),
    info.leetcodeUrl?.replace(/^https?:\/\/(www\.)?/, ''),
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 py-6 px-4">
      {/* Top Recruiter Action Bar */}
      <div className="max-w-[820px] mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 bg-[#0D1322] border border-white/10 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onExitPublic}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> RankFirst Studio
          </button>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              {data.title}
            </div>
            <div className="text-[10px] text-slate-400 flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Eye className="w-3 h-3 text-sky-400" /> {data.viewCount} views
              </span>
              <span className="inline-flex items-center gap-1">
                <Download className="w-3 h-3 text-emerald-400" /> {data.downloadCount} downloads
              </span>
              <span>Slug: /r/{data.slug}</span>
            </div>
          </div>
        </div>
        <button
          onClick={handleDownloadPdf}
          disabled={downloading}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow"
        >
          {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          Download Vector PDF
        </button>
      </div>

      {/* Rendered Printable A4 Sheet */}
      <div className="max-w-[780px] mx-auto bg-white text-slate-900 rounded-sm shadow-2xl p-8 space-y-4">
        <header className="pb-3 border-b-2" style={{ borderColor: accent }}>
          <h1 className="text-2xl font-bold" style={{ color: accent }}>
            {info.fullName || 'Candidate'}
          </h1>
          {info.headline && <p className="text-xs font-semibold text-slate-600 mt-0.5">{info.headline}</p>}
          {contactItems.length > 0 && (
            <p className="text-[10.5px] text-slate-600 mt-1 flex flex-wrap gap-x-2">
              {contactItems.join(' | ')}
            </p>
          )}
        </header>

        {content.summaryText && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-wider pb-0.5 mb-1 border-b" style={{ color: accent, borderColor: accent }}>
              Professional Summary
            </h2>
            <p className="text-[11px] leading-relaxed text-slate-700">{content.summaryText}</p>
          </section>
        )}

        {content.technicalSkills?.length > 0 && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-wider pb-0.5 mb-1 border-b" style={{ color: accent, borderColor: accent }}>
              Technical Skills
            </h2>
            <div className="space-y-0.5 text-[11px] text-slate-700">
              {content.technicalSkills.map((g, i) => (
                <div key={i}>
                  <span className="font-bold text-slate-900">{g.category}: </span>
                  {(g.skills || []).join(', ')}
                </div>
              ))}
            </div>
          </section>
        )}

        {content.experience?.length > 0 && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-wider pb-0.5 mb-1.5 border-b" style={{ color: accent, borderColor: accent }}>
              Professional Experience
            </h2>
            <div className="space-y-2.5">
              {content.experience.map((e, i) => (
                <div key={i}>
                  <div className="flex justify-between text-[11.5px] font-bold text-slate-900">
                    <span>
                      {e.title} <span className="font-semibold text-slate-600">— {e.company}</span>
                    </span>
                    <span className="text-[10px] font-normal italic text-slate-500">
                      {e.startDate} – {e.current ? 'Present' : e.endDate}
                    </span>
                  </div>
                  <ul className="mt-1 list-disc pl-4 text-[10.8px] text-slate-700 space-y-0.5">
                    {(e.bullets || []).map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {content.projects?.length > 0 && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-wider pb-0.5 mb-1.5 border-b" style={{ color: accent, borderColor: accent }}>
              Projects
            </h2>
            <div className="space-y-2.5">
              {content.projects.map((p, i) => (
                <div key={i}>
                  <div className="flex justify-between text-[11.5px] font-bold text-slate-900">
                    <span>
                      {p.name}
                      {p.roleOrTechStack ? <span className="font-normal italic text-slate-600"> | {p.roleOrTechStack}</span> : null}
                    </span>
                    <span className="text-[10px] font-normal italic text-slate-500">{p.duration}</span>
                  </div>
                  <ul className="mt-1 list-disc pl-4 text-[10.8px] text-slate-700 space-y-0.5">
                    {(p.bullets || []).map((b, bi) => (
                      <li key={bi}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {content.education?.length > 0 && (
          <section>
            <h2 className="text-[11px] font-bold uppercase tracking-wider pb-0.5 mb-1 border-b" style={{ color: accent, borderColor: accent }}>
              Education
            </h2>
            {content.education.map((ed, i) => (
              <div key={i} className="flex justify-between text-[11px]">
                <span>
                  <span className="font-bold text-slate-900">{ed.degree}</span> {ed.fieldOfStudy} — {ed.institution}
                </span>
                <span className="text-slate-600">
                  {ed.startDate}–{ed.endDate} {ed.gpaOrScore ? `| ${ed.gpaOrScore}` : ''}
                </span>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
