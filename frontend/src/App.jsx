import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  FileSearch,
  UserCheck,
  Target,
  LayoutGrid,
  FolderArchive,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Kanban,
  Key,
} from 'lucide-react';
import RescueLandingView from './views/RescueLandingView';
import MasterProfileStudio from './views/MasterProfileStudio';
import JdGapStudio from './views/JdGapStudio';
import TemplateGalleryStudio from './views/TemplateGalleryStudio';
import ResumeVaultView from './views/ResumeVaultView';
import ApplicationKanbanView from './views/ApplicationKanbanView';
import PublicResumeView from './views/PublicResumeView';
import AuthModal from './components/AuthModal';
import InterviewPrepDrawer from './components/InterviewPrepDrawer';
import AiSettingsModal from './components/AiSettingsModal';
import AiAssistantWidget from './components/AiAssistantWidget';
import { DEFAULT_GUEST_PROFILE, EMPTY_BLANK_PROFILE } from './data/defaultProfile';
import { TEMPLATES_REGISTRY } from './data/templatesRegistry';
import { authApi, profileApi, templatesApi } from './api/client';

const NAV_ITEMS = [
  { id: 'rescue', label: 'Rescue Scanner', icon: FileSearch },
  { id: 'master-profile', label: 'Master Profile', icon: UserCheck },
  { id: 'jd-studio', label: 'JD Gap & Consent', icon: Target },
  { id: 'templates', label: '100 ATS Templates', icon: LayoutGrid },
  { id: 'vault', label: 'Resume Storage', icon: FolderArchive },
  { id: 'kanban', label: 'Job Tracker', icon: Kanban },
];

export default function App() {
  const [publicSlug, setPublicSlug] = useState(() => {
    const m = window.location.pathname.match(/^\/r\/([^/]+)\/?$/);
    return m ? m[1] : null;
  });
  const [activeView, setActiveView] = useState('rescue');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('rf_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem('rf_guest_profile');
      return saved ? JSON.parse(saved) : DEFAULT_GUEST_PROFILE;
    } catch {
      return DEFAULT_GUEST_PROFILE;
    }
  });
  const [paperConfig, setPaperConfig] = useState(() => {
    try {
      const saved = localStorage.getItem('rf_paper_config');
      return saved ? JSON.parse(saved) : { fitScale: 1.0, autoFit: true, marginPx: 28, regionPreset: 'INDIA', customSectionTitles: {} };
    } catch {
      return { fitScale: 1.0, autoFit: true, marginPx: 28, regionPreset: 'INDIA', customSectionTitles: {} };
    }
  });
  const [templates, setTemplates] = useState(TEMPLATES_REGISTRY);
  const [selectedTemplate, setSelectedTemplate] = useState(() => {
    try {
      const code = localStorage.getItem('rf_selected_template_code');
      return (code && TEMPLATES_REGISTRY.find((t) => t.templateCode === code)) || TEMPLATES_REGISTRY[0];
    } catch {
      return TEMPLATES_REGISTRY[0];
    }
  });
  const [loadedResumeContent, setLoadedResumeContent] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [welcomeBanner, setWelcomeBanner] = useState(null);
  const [toast, setToast] = useState(null);
  const [vaultRefreshKey, setVaultRefreshKey] = useState(0);
  const [editingStoredResume, setEditingStoredResume] = useState(null);
  const [prepModal, setPrepModal] = useState({ open: false, jdMeta: null, missingKeywords: [] });
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState(() => ({
    provider: localStorage.getItem('rf_ai_provider') || 'BUILTIN',
    hasGemini: !!localStorage.getItem('rf_gemini_key'),
    hasOpenAi: !!localStorage.getItem('rf_openai_key'),
  }));

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 4000);
  };

  useEffect(() => {
    templatesApi
      .list('ALL')
      .then((list) => {
        if (list?.length) {
          setTemplates(list);
          setSelectedTemplate((curr) => {
            const code = curr?.templateCode || 'TPL-01';
            const dbMatch = list.find((t) => t.templateCode === code) || list[0];
            return { ...(TEMPLATES_REGISTRY.find((r) => r.templateCode === dbMatch.templateCode) || {}), ...dbMatch };
          });
        }
      })
      .catch(() => {
        // fallback already initialized to TEMPLATES_REGISTRY
      });
  }, []);

  useEffect(() => {
    if (!user) {
      try {
        localStorage.setItem('rf_guest_profile', JSON.stringify(profile));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [profile, user]);

  useEffect(() => {
    try {
      localStorage.setItem('rf_paper_config', JSON.stringify(paperConfig));
    } catch {}
  }, [paperConfig]);

  useEffect(() => {
    if (selectedTemplate?.templateCode) {
      try {
        localStorage.setItem('rf_selected_template_code', selectedTemplate.templateCode);
      } catch {}
    }
  }, [selectedTemplate?.templateCode]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeView]);

  useEffect(() => {
    if (user) {
      profileApi
        .get()
        .then((p) => {
          if (p && (p.personalInfo?.fullName || p.summaryText)) {
            setProfile(p);
            if (p.personalInfo?.fullName && p.personalInfo.fullName !== user.fullName) {
              const updatedUser = { ...user, fullName: p.personalInfo.fullName };
              setUser(updatedUser);
              localStorage.setItem('rf_user', JSON.stringify(updatedUser));
            }
          }
        })
        .catch(() => {});
    }
  }, [user?.id]);

  const handleLogout = async () => {
    await authApi.logout();
    localStorage.removeItem('rf_access_token');
    localStorage.removeItem('rf_refresh_token');
    localStorage.removeItem('rf_user');
    setUser(null);
    setWelcomeBanner(null);
    setProfile(DEFAULT_GUEST_PROFILE);
    setLoadedResumeContent(null);
    showToast('Signed out & session tokens revoked securely.', 'info');
  };

  const handleLoadFromVault = (version) => {
    if (version.tailoredContent) {
      setLoadedResumeContent(version.tailoredContent);
    }
    const matchingTpl = templates.find((t) => t.id === version.templateId);
    if (matchingTpl) setSelectedTemplate(matchingTpl);
    setActiveView('jd-studio');
    showToast(`Loaded "${version.versionTitle}" into JD Studio`, 'success');
  };

  const handleModifyStoredResume = (item) => {
    if (item?.profileData) {
      setProfile(JSON.parse(JSON.stringify(item.profileData)));
    }
    const matchingTpl = templates.find(
      (t) => t.id === item.templateId || t.templateCode === item.templateCode
    );
    if (matchingTpl) setSelectedTemplate(matchingTpl);
    setEditingStoredResume({
      id: item.id,
      title: item.title,
      resumeType: item.resumeType,
    });
    setActiveView('master-profile');
    showToast(`Opened "${item.title}" in Master Profile Studio for editing`, 'success');
  };

  const handleModifyVaultVersion = (version) => {
    if (version?.tailoredContent) {
      setProfile((prev) => ({
        ...prev,
        ...version.tailoredContent,
        targetRole: version.targetJobTitle || prev?.targetRole || 'Software Engineer',
      }));
    }
    const matchingTpl = templates.find((t) => t.id === version.templateId);
    if (matchingTpl) setSelectedTemplate(matchingTpl);
    setEditingStoredResume(null);
    setActiveView('master-profile');
    showToast(`Loaded "${version.versionTitle}" into Master Profile Studio`, 'success');
  };

  const userInitials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'RF';

  if (publicSlug) {
    return (
      <PublicResumeView
        slug={publicSlug}
        onExitPublic={() => {
          window.history.pushState({}, '', '/');
          setPublicSlug(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-studio-grid text-slate-100 flex flex-col">
      {/* Floating Executive Navigation Bar */}
      <header className="sticky top-0 z-40 bg-[#04070F]/80 backdrop-blur-2xl border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveView('rescue')}
            className="flex items-center gap-3 text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-emerald-400 flex items-center justify-center shadow-lg shadow-indigo-500/30 ring-1 ring-white/20 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold tracking-tight text-white">RankFirst ATS</span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-mono font-bold text-emerald-300">
                  PRO
                </span>
              </div>
              <div className="text-[10px] font-mono text-emerald-400/90 tracking-wider">2027 AI-ATS ARCHITECT</div>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-1 bg-slate-950/80 p-1.5 rounded-2xl border border-white/10 shadow-inner">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveView(id)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md shadow-indigo-600/35 ring-1 ring-white/15"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAiSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition ${
                aiConfig.provider !== 'BUILTIN' && (aiConfig.hasGemini || aiConfig.hasOpenAi)
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                  : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white hover:border-indigo-400/40'
              }`}
              title="Optional: Add your Google Gemini or OpenAI API key"
            >
              <Key className="w-3.5 h-3.5 text-amber-400" />
              {aiConfig.provider === 'GEMINI' && aiConfig.hasGemini
                ? 'Gemini Live'
                : aiConfig.provider === 'OPENAI' && aiConfig.hasOpenAi
                ? 'OpenAI Live'
                : 'AI Key (Optional)'}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 bg-slate-900/90 border border-white/10 pl-1.5 pr-3 py-1 rounded-full">
                  <span className="w-6 h-6 rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 text-[10px] font-bold text-white flex items-center justify-center">
                    {userInitials}
                  </span>
                  <span className="text-xs font-medium text-slate-200">{user.fullName}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 border border-white/10 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-xs font-bold text-white inline-flex items-center gap-1.5 transition shadow-md shadow-indigo-600/30 ring-1 ring-white/15"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In / Register
              </button>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="lg:hidden flex overflow-x-auto gap-1.5 px-4 pb-2.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveView(id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                activeView === id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-900 text-slate-400 border border-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <AnimatePresence>
          {welcomeBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-6 rounded-2xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/70 via-slate-900/95 to-indigo-950/70 p-5 sm:p-6 shadow-2xl shadow-emerald-950/30"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Email Verified &amp; AES-256 Encrypted Vault Activated
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white">
                    Welcome to RankFirst ATS, {welcomeBanner.fullName}!
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                    {welcomeBanner.message ||
                      'Your career vault is encrypted at rest and ready. Start by scanning an old PDF resume, editing your Master Profile, or choosing one of 100 ATS templates.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setActiveView('master-profile');
                      setWelcomeBanner(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
                  >
                    Build Master Profile
                  </button>
                  <button
                    onClick={() => {
                      setActiveView('templates');
                      setWelcomeBanner(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
                  >
                    Browse 100 Templates
                  </button>
                  <button
                    onClick={() => setWelcomeBanner(null)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            {activeView === 'rescue' && (
              <RescueLandingView
                onApplyRescuedProfile={(p) => setProfile(p)}
                onNavigate={setActiveView}
                onToast={showToast}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
              />
            )}
            {activeView === 'master-profile' && (
              <MasterProfileStudio
                profile={profile}
                setProfile={setProfile}
                selectedTemplate={selectedTemplate}
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
                paperConfig={paperConfig}
                onPaperConfigChange={setPaperConfig}
                onOpenInterviewPrep={() => setPrepModal({ open: true, jdMeta: null, missingKeywords: [] })}
                editingStoredResume={editingStoredResume}
                onEditingStoredResumeChange={setEditingStoredResume}
                onStoredResumeSaved={() => setVaultRefreshKey((k) => k + 1)}
                onOpenStorage={() => setActiveView('vault')}
              />
            )}
            {activeView === 'jd-studio' && (
              <JdGapStudio
                profile={profile}
                setProfile={setProfile}
                selectedTemplate={selectedTemplate}
                user={user}
                onToast={showToast}
                onVersionSaved={() => setVaultRefreshKey((k) => k + 1)}
                loadedResumeContent={loadedResumeContent}
                paperConfig={paperConfig}
                onPaperConfigChange={setPaperConfig}
                onOpenInterviewPrep={(jdMeta, missingKeywords) =>
                  setPrepModal({ open: true, jdMeta, missingKeywords: missingKeywords || [] })
                }
              />
            )}
            {activeView === 'templates' && (
              <TemplateGalleryStudio
                templates={templates}
                selectedTemplate={selectedTemplate}
                onSelectTemplate={setSelectedTemplate}
                profile={profile}
                onToast={showToast}
                paperConfig={paperConfig}
                onPaperConfigChange={setPaperConfig}
              />
            )}
            {activeView === 'vault' && (
              <ResumeVaultView
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
                refreshKey={vaultRefreshKey}
                onLoadIntoStudio={handleLoadFromVault}
                onModifyStoredResume={handleModifyStoredResume}
                onModifyVaultVersion={handleModifyVaultVersion}
                templates={templates}
                onCreateNewResume={() => setActiveView('master-profile')}
              />
            )}
            {activeView === 'kanban' && (
              <ApplicationKanbanView
                user={user}
                onOpenAuth={() => setAuthOpen(true)}
                onToast={showToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={(u, meta) => {
          setUser(u);
          if (meta?.newRegistration) {
            setProfile({
              ...EMPTY_BLANK_PROFILE,
              personalInfo: {
                ...EMPTY_BLANK_PROFILE.personalInfo,
                fullName: u.fullName || '',
                email: u.email || '',
                headline: u.targetRole || '',
              },
              targetRole: u.targetRole || 'Software Engineer',
              experienceLevel: u.experienceLevel || 'STUDENT_FRESHER',
            });
            setWelcomeBanner({
              fullName: u.fullName,
              targetRole: u.targetRole,
              message: meta.welcomeMessage,
            });
            showToast(meta.welcomeMessage || `Welcome to RankFirst ATS, ${u.fullName}!`, 'success');
          } else {
            setWelcomeBanner(null);
            showToast(`Welcome back, ${u.fullName}!`, 'success');
          }
        }}
      />

      {/* Optional Gemini / OpenAI BYOK Settings Modal */}
      <AiSettingsModal
        open={aiSettingsOpen}
        onClose={() => setAiSettingsOpen(false)}
        onAiConfigChanged={setAiConfig}
        onToast={showToast}
      />

      <footer className="border-t border-white/[0.08] bg-[#04070F]/90 backdrop-blur-xl py-4 px-6 text-xs text-slate-400">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-slate-200">RankFirst ATS</span>
            <span className="text-slate-600">·</span>
            <span className="text-[11px] text-slate-400">
              {templates.length || 100} ATS-Safe Patterns · PDF / DOCX / TXT / LaTeX / JSON
            </span>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-indigo-500/15 via-violet-500/15 to-emerald-500/15 border border-white/10 text-[11px] shadow-sm">
            <span className="text-slate-400">Developed by</span>
            <span className="font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-white to-emerald-300">
              Syed Junaid Hussain
            </span>
          </div>
        </div>
      </footer>

      {/* Interview Prep Drawer */}
      <InterviewPrepDrawer
        open={prepModal.open}
        onClose={() => setPrepModal((p) => ({ ...p, open: false }))}
        profile={profile}
        jdMeta={prepModal.jdMeta}
        missingKeywords={prepModal.missingKeywords}
        onToast={showToast}
      />

      {/* AI Career Assistant Widget */}
      <AiAssistantWidget
        profile={profile}
        activeView={activeView}
        user={user}
        aiConfig={aiConfig}
        onNavigate={setActiveView}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        onToast={showToast}
      />

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-20 right-5 z-50 max-w-sm rounded-2xl px-4 py-3 shadow-2xl border bg-[#0F172A]/95 backdrop-blur-xl border-white/15 flex items-center gap-2.5 text-xs"
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="text-slate-100">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
