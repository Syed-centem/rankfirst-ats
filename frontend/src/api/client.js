import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('rf_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const aiProvider = localStorage.getItem('rf_ai_provider');
  const geminiKey = localStorage.getItem('rf_gemini_key');
  const openaiKey = localStorage.getItem('rf_openai_key');
  if (aiProvider && aiProvider !== 'BUILTIN') config.headers['X-AI-Provider'] = aiProvider;
  if (geminiKey) config.headers['X-Gemini-Api-Key'] = geminiKey;
  if (openaiKey) config.headers['X-OpenAI-Api-Key'] = openaiKey;
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

const flushQueue = (error, token = null) => {
  pendingQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
};

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && !original.url?.includes('/auth/')) {
      const refreshToken = localStorage.getItem('rf_refresh_token');
      if (!refreshToken) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        }).then((newToken) => {
          original.headers.Authorization = `Bearer ${newToken}`;
          return api(original);
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const { data } = await axios.post(`${API_BASE}/auth/refresh`, { refreshToken });
        localStorage.setItem('rf_access_token', data.accessToken);
        localStorage.setItem('rf_refresh_token', data.refreshToken);
        localStorage.setItem('rf_user', JSON.stringify(data.user));
        flushQueue(null, data.accessToken);
        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (refreshErr) {
        flushQueue(refreshErr, null);
        localStorage.removeItem('rf_access_token');
        localStorage.removeItem('rf_refresh_token');
        localStorage.removeItem('rf_user');
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const extractErrorMessage = (err) => {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.message) return err.message;
  return 'An unexpected network or server error occurred.';
};

export const authApi = {
  sendVerification: (email) => api.post('/auth/send-verification', { email }).then((r) => r.data),
  verifyEmail: (email, code) => api.post('/auth/verify-email', { email, code }).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data).catch(() => null),
};

export const profileApi = {
  get: () => api.get('/profile').then((r) => r.data),
  save: (payload) => api.put('/profile', payload).then((r) => r.data),
};

export const rescueApi = {
  uploadFile: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/rescue/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  auditText: (text, fileName = 'pasted-resume.txt') =>
    api.post('/rescue/text', { text, fileName }).then((r) => r.data),
};

export const rolesApi = {
  list: () => api.get('/roles').then((r) => r.data),
  getBlueprint: (targetRole, experienceLevel) =>
    api.post('/roles/blueprint', { targetRole, experienceLevel }).then((r) => r.data),
};

export const jdApi = {
  analyze: (payload) => api.post('/jd/analyze', payload).then((r) => r.data),
  uploadFile: (file, meta, guestProfile) => {
    const fd = new FormData();
    fd.append('file', file);
    if (meta.targetJobTitle) fd.append('targetJobTitle', meta.targetJobTitle);
    if (meta.targetCompany) fd.append('targetCompany', meta.targetCompany);
    if (meta.experienceLevel) fd.append('experienceLevel', meta.experienceLevel);
    if (guestProfile) fd.append('guestProfileJson', JSON.stringify(guestProfile));
    return api.post('/jd/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  build: (payload) => api.post('/jd/build', payload).then((r) => r.data),
};

export const templatesApi = {
  list: (category = 'ALL') =>
    api.get('/templates', { params: category && category !== 'ALL' ? { category } : {} }).then((r) => r.data),
};

export const advisorApi = {
  rewriteBullet: (bullet, targetRole, techContext, tone = 'MAKE_STRONGER', jdKeywords = '') =>
    api
      .post('/advisor/rewrite-bullet', {
        bullet,
        targetRole,
        techContext,
        tone,
        jdKeywords: Array.isArray(jdKeywords) ? jdKeywords.join(', ') : jdKeywords,
      })
      .then((r) => r.data),
  simulateAts: (content) =>
    api.post('/advisor/simulate-ats', content).then((r) => r.data),
  generateOutreach: (payload) =>
    api.post('/advisor/generate-outreach', payload).then((r) => r.data),
};

export const coWriterApi = {
  getAiStatus: () => api.get('/cowriter/ai-status').then((r) => r.data),
  testKey: (payload) => api.post('/cowriter/test-key', payload).then((r) => r.data),
  generateSummary: (payload) => api.post('/cowriter/summary', payload).then((r) => r.data),
  expandNotes: (payload) => api.post('/cowriter/expand-notes', payload).then((r) => r.data),
  suggestSkills: (payload) => api.post('/cowriter/suggest-skills', payload).then((r) => r.data),
  interviewPrep: (payload) => api.post('/cowriter/interview-prep', payload).then((r) => r.data),
  assistantChat: (payload) => api.post('/cowriter/assistant', payload).then((r) => r.data),
};

export const shareApi = {
  listMine: () => api.get('/share').then((r) => r.data),
  publish: (payload) => api.post('/share', payload).then((r) => r.data),
  revoke: (id) => api.delete(`/share/${id}`),
  getPublic: (slug) => api.get(`/public/resume/${slug}`).then((r) => r.data),
  downloadPublicPdf: async (slug) => {
    const res = await api.get(`/public/resume/${slug}/download`, { responseType: 'blob' });
    triggerBlobDownload(res.data, `${slug}.pdf`);
  },
};

export const kanbanApi = {
  list: () => api.get('/applications').then((r) => r.data),
  create: (payload) => api.post('/applications', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/applications/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/applications/${id}`),
};

export const vaultApi = {
  list: () => api.get('/resumes').then((r) => r.data),
  get: (id) => api.get(`/resumes/${id}`).then((r) => r.data),
  remove: (id) => api.delete(`/resumes/${id}`),
  exportSaved: async (versionId, format, filenameBase = 'RankFirst-Resume') => {
    const res = await api.post(`/resumes/${versionId}/export/${format}`, null, { responseType: 'blob' });
    triggerBlobDownload(res.data, `${filenameBase}.${format}`);
  },
  exportPreview: async (format, templateOverride, content, filenameBase = 'RankFirst-Resume') => {
    const res = await api.post(
      `/resumes/preview-export/${format}`,
      {
        templateId: templateOverride?.id || null,
        accentColor: templateOverride?.accentColor || null,
        fontFamily: templateOverride?.fontFamily || null,
        layoutConfigJson: templateOverride?.layoutConfigJson || null,
        content,
      },
      { responseType: 'blob' }
    );
    triggerBlobDownload(res.data, `${filenameBase}.${format}`);
  },
};

export function triggerBlobDownload(blob, filename) {
  const url = window.URL.createObjectURL(new Blob([blob]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export default api;
