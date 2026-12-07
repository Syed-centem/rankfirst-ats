import React, { useEffect, useState } from 'react';
import { Download, Eye, Loader2, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';
import { shareApi, extractErrorMessage } from '../api/client';
import { findTemplatePreset } from '../data/templatesRegistry';
import ResumeSheetRenderer from '../components/ResumeSheetRenderer';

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
  const preset = findTemplatePreset(data.templateCode);
  let cfg = {};
  try {
    if (data.templateConfigJson) cfg = JSON.parse(data.templateConfigJson);
  } catch {
    // ignore malformed config
  }
  const effectiveTemplate = {
    ...preset,
    accentColor: cfg.accentColor || preset.accentColor,
    fontFamily: cfg.fontFamily || preset.fontFamily,
  };
  const paperConfig = {
    fitScale: cfg.fitScale || 1.0,
    marginPx: cfg.pageMargin || 28,
    regionPreset: cfg.regionPreset || 'INDIA',
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 py-6 px-4">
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

      <ResumeSheetRenderer
        content={content}
        template={effectiveTemplate}
        paperConfig={paperConfig}
        sheetId="public-resume-sheet"
        enablePrintPortal={true}
      />
    </div>
  );
}
