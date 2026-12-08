export const RESUME_TYPES = [
  'Java Full Stack',
  'Backend / SDE',
  'Frontend / React',
  'Data / AI',
  'Mobile / Android',
  'Internship / Fresher',
  'General / Custom',
];

const STORAGE_KEY = 'rf_resume_storage_v1';

export function listStoredResumes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveStoredResume({
  id = null,
  title,
  resumeType,
  targetRole,
  templateId = null,
  templateCode = 'TPL-01',
  templateName = 'Classic ATS',
  profileData,
}) {
  const existing = listStoredResumes();
  const cleanTitle = (title || '').trim() || 'Untitled Resume';
  const cleanType = (resumeType || '').trim() || 'General / Custom';
  const snapshot = JSON.parse(JSON.stringify(profileData || {}));
  const now = new Date().toISOString();

  let savedItem;
  let nextList;

  if (id && existing.some((item) => item.id === id)) {
    nextList = existing.map((item) => {
      if (item.id !== id) return item;
      savedItem = {
        ...item,
        title: cleanTitle,
        resumeType: cleanType,
        targetRole: targetRole || snapshot.targetRole || '',
        templateId,
        templateCode,
        templateName,
        profileData: snapshot,
        updatedAt: now,
      };
      return savedItem;
    });
  } else {
    savedItem = {
      id: `stored-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      resumeType: cleanType,
      targetRole: targetRole || snapshot.targetRole || '',
      templateId,
      templateCode,
      templateName,
      profileData: snapshot,
      createdAt: now,
      updatedAt: now,
    };
    nextList = [savedItem, ...existing];
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  return { savedItem, items: nextList };
}

export function deleteStoredResume(id) {
  const nextList = listStoredResumes().filter((item) => item.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
  return nextList;
}

export function computeResumeCompleteness(profile) {
  let score = 0;
  const info = profile?.personalInfo || {};
  if (info.fullName) score += 12;
  if (info.email) score += 12;
  if (info.phone) score += 10;
  if (info.linkedinUrl || info.githubUrl) score += 10;
  if (profile?.summaryText?.trim()) score += 12;
  if (profile?.technicalSkills?.length) score += 14;
  if (profile?.projects?.length || profile?.experience?.length) score += 18;
  if (profile?.education?.length) score += 12;
  return Math.min(100, score);
}
