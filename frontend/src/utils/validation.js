const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^\+?[0-9\s\-().]{7,20}$/;
const LINKEDIN_RE = /^(https?:\/\/)?([a-z0-9-]+\.)?linkedin\.com\/(in|pub)\/[A-Za-z0-9._%-]+(\/.*|\?.*)?$/i;
const GITHUB_RE = /^(https?:\/\/)?([a-z0-9-]+\.)?github\.com\/[A-Za-z0-9._-]+(\/.*|\?.*)?$/i;
const URL_RE = /^(https?:\/\/)?[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/.*|\?.*)?$/i;
const LEETCODE_RE = /^(https?:\/\/)?([a-z0-9-]+\.)?leetcode\.com\/(u\/)?[A-Za-z0-9._-]+(\/.*|\?.*)?$/i;

export function evaluatePasswordStrength(password = '', email = '') {
  const pwd = String(password || '');
  const handle = String(email || '').split('@')[0]?.toLowerCase() || '';
  const checks = [
    { id: 'len', label: 'At least 8 characters', ok: pwd.length >= 8 },
    { id: 'upper', label: '1 uppercase letter (A–Z)', ok: /[A-Z]/.test(pwd) },
    { id: 'lower', label: '1 lowercase letter (a–z)', ok: /[a-z]/.test(pwd) },
    { id: 'num', label: '1 number (0–9)', ok: /\d/.test(pwd) },
    { id: 'special', label: '1 special character (!@#$%^&*)', ok: /[^A-Za-z0-9]/.test(pwd) },
  ];
  const containsEmail = handle.length >= 3 && pwd.toLowerCase().includes(handle);
  const passedCount = checks.filter((c) => c.ok).length;
  const isStrong = passedCount === checks.length && !containsEmail;
  return { checks, passedCount, containsEmail, isStrong };
}

export function validateProfileField(field, value) {
  const v = String(value || '').trim();
  switch (field) {
    case 'fullName':
      if (!v) return { status: 'error', message: 'Full name is required for ATS header.' };
      if (v.length < 2) return { status: 'error', message: 'Enter at least 2 characters.' };
      return { status: 'valid', message: 'Valid candidate name' };

    case 'email':
      if (!v) return { status: 'error', message: 'Email is required for recruiter contact.' };
      if (!EMAIL_RE.test(v)) return { status: 'error', message: 'Enter a valid email (e.g., name@domain.com).' };
      return { status: 'valid', message: 'Valid email address' };

    case 'phone': {
      if (!v) return { status: 'warn', message: 'Recommended: include phone with country code (e.g., +91 1234567890).' };
      const digits = v.replace(/[^0-9]/g, '');
      if (!PHONE_RE.test(v) || digits.length < 7 || digits.length > 15) {
        return { status: 'error', message: 'Use 7–15 digits with country code (e.g., +91 1234567890).' };
      }
      if (!v.startsWith('+')) {
        return { status: 'warn', message: 'Looks valid, consider adding country code (e.g., +91 ...).' };
      }
      return { status: 'valid', message: 'Correct phone format with country code' };
    }

    case 'headline':
      if (!v) return { status: 'warn', message: 'Add a role-targeted headline (e.g., Java Full Stack Developer).' };
      if (v.length < 8) return { status: 'warn', message: 'Headline is short — include target role & top stack.' };
      return { status: 'valid', message: 'Strong ATS headline' };

    case 'location':
      if (!v) return { status: 'warn', message: 'Add City, Country (e.g., Bengaluru, India).' };
      return { status: 'valid', message: 'Valid location' };

    case 'linkedinUrl':
      if (!v) return { status: 'warn', message: 'Optional, recommended: https://linkedin.com/in/your-username' };
      if (!LINKEDIN_RE.test(v)) {
        return { status: 'warn', message: 'Tip: LinkedIn URL usually looks like https://linkedin.com/in/your-username' };
      }
      return { status: 'valid', message: 'Correctly entered LinkedIn profile URL' };

    case 'githubUrl':
      if (!v) return { status: 'warn', message: 'Optional, recommended for tech roles: https://github.com/your-username' };
      if (!GITHUB_RE.test(v)) {
        return { status: 'warn', message: 'Tip: GitHub URL usually looks like https://github.com/your-username' };
      }
      return { status: 'valid', message: 'Correctly entered GitHub profile URL' };

    case 'portfolioUrl':
      if (!v) return { status: 'neutral', message: '' };
      if (!URL_RE.test(v)) {
        return { status: 'warn', message: 'Tip: Portfolio URL should look like https://yoursite.dev' };
      }
      return { status: 'valid', message: 'Valid Portfolio URL' };

    case 'leetcodeUrl':
      if (!v) return { status: 'neutral', message: '' };
      if (!LEETCODE_RE.test(v)) {
        return { status: 'warn', message: 'Tip: LeetCode URL usually looks like https://leetcode.com/u/your-username' };
      }
      return { status: 'valid', message: 'Correctly entered LeetCode URL' };

    default:
      return { status: 'neutral', message: '' };
  }
}

export function validateMasterProfile(profile) {
  const info = profile?.personalInfo || {};
  const fields = ['fullName', 'email', 'phone', 'headline', 'location', 'linkedinUrl', 'githubUrl', 'portfolioUrl', 'leetcodeUrl'];
  const fieldStates = {};
  const errors = [];

  for (const f of fields) {
    const res = validateProfileField(f, info[f]);
    fieldStates[f] = res;
    if (res.status === 'error') {
      errors.push(`${f}: ${res.message}`);
    }
  }

  const summaryLen = (profile?.summaryText || '').trim().length;
  const summaryState =
    summaryLen === 0
      ? { status: 'warn', message: 'Add a 2–4 line summary with role keywords.' }
      : summaryLen < 40
      ? { status: 'warn', message: 'Summary is brief — aim for 120–450 characters.' }
      : { status: 'valid', message: `Strong summary (${summaryLen} chars)` };

  const skillsCount = (profile?.technicalSkills || []).reduce((acc, g) => acc + (g.skills?.length || 0), 0);
  const expCount = profile?.experience?.length || 0;
  const projCount = profile?.projects?.length || 0;
  const eduCount = profile?.education?.length || 0;

  return {
    fieldStates,
    summaryState,
    errors,
    hasBlockingErrors: errors.length > 0,
    stats: {
      validPersonalCount: fields.filter((f) => fieldStates[f].status === 'valid').length,
      totalCheckedPersonal: fields.filter((f) => fieldStates[f].status !== 'neutral').length,
      skillsCount,
      expCount,
      projCount,
      eduCount,
    },
  };
}
