export const EMPTY_BLANK_PROFILE = {
  personalInfo: {
    fullName: '',
    email: '',
    headline: '',
    phone: '',
    location: '',
    linkedinUrl: '',
    githubUrl: '',
    portfolioUrl: '',
    leetcodeUrl: '',
  },
  targetRole: 'Software Engineer',
  experienceLevel: 'STUDENT_FRESHER',
  summaryText: '',
  technicalSkills: [],
  experience: [],
  projects: [],
  education: [],
  certifications: [],
  achievements: [],
  languages: [],
  sectionOrder: ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS', 'LANGUAGES'],
};

export const DEFAULT_GUEST_PROFILE = {
  personalInfo: {
    fullName: 'Syed Junaid Hussain',
    email: 'syed.junaid@rankfirst.ai',
    headline: 'Java Full Stack Developer | Spring Boot, React & MySQL',
    phone: '+91 1234567890',
    location: 'Bengaluru, India',
    linkedinUrl: 'https://linkedin.com/in/syed-junaid-hussain',
    githubUrl: 'https://github.com/syed-junaid-hussain',
    portfolioUrl: 'https://syedjunaidhussain.dev',
    leetcodeUrl: 'https://leetcode.com/u/syed_junaid_dsa',
  },
  targetRole: 'Java Full Stack Developer',
  experienceLevel: 'STUDENT_FRESHER',
  summaryText:
    'Computer Science graduate and Java Full Stack Developer experienced in building RESTful Spring Boot microservices, React 18 applications, and indexed MySQL schemas with clean layered architecture.',
  technicalSkills: [
    { category: 'Backend & Languages', skills: ['Java', 'Spring Boot', 'Spring Security', 'Hibernate / JPA', 'SQL'] },
    { category: 'Frontend & Web', skills: ['React', 'JavaScript', 'Tailwind CSS', 'HTML5', 'CSS3'] },
    { category: 'Databases & Tooling', skills: ['MySQL', 'Git', 'Maven', 'RESTful APIs'] },
  ],
  experience: [
    {
      company: 'FinPulse Technologies',
      title: 'Software Engineering Intern',
      location: 'Bengaluru, India',
      startDate: 'May 2026',
      endDate: 'Aug 2026',
      current: false,
      bullets: [
        'Engineered 12+ Spring Boot RESTful APIs with Bean Validation and JWT authentication, reducing onboarding latency by 32%.',
        'Optimized MySQL reporting queries using composite indexes, improving dashboard API response time from 640ms to 145ms.',
      ],
    },
  ],
  projects: [
    {
      name: 'CloudLedger Expense & Invoice Engine',
      roleOrTechStack: 'Java 17, Spring Boot, MySQL, React, JWT',
      link: 'https://github.com/syed-junaid-hussain/cloudledger',
      duration: '',
      bullets: [
        'Architected a full-stack multi-tenant expense platform handling 5,000+ monthly transactions with stateless JWT security.',
        'Built interactive React analytics dashboards with Axios interceptors and automated PDF invoice generation.',
      ],
    },
  ],
  education: [
    {
      institution: 'National Institute of Technology',
      degree: 'B.Tech',
      fieldOfStudy: 'Computer Science & Engineering',
      location: 'India',
      startDate: '2022',
      endDate: '2026',
      gpaOrScore: '8.84 / 10.0 CGPA',
      coursework: [],
    },
  ],
  certifications: [
    {
      name: 'Oracle Certified Foundations Associate — Java',
      issuer: 'Oracle',
      date: '',
      credentialUrl: '',
    },
  ],
  achievements: [
    'Solved 350+ Data Structures & Algorithms problems on LeetCode.',
    'Finalist at Smart India Hackathon among 180+ competing engineering teams.',
  ],
  languages: ['English (Fluent)', 'Hindi (Native)'],
  sectionOrder: ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS', 'LANGUAGES'],
};

export const SAMPLE_MESSY_RESUME_TEXT = `Rohan Verma
Creative Coder     |     Web Enthusiast

About Me
I am a motivated student looking for an exciting job where I can use my skills and grow with the team.

Toolbox
Java, HTML, CSS, MySQL, React, Git

Career History
Intern at WebSpark Solutions
Worked on backend tasks and helped fix bugs in the website.
Attended daily team meetings and wrote code for pages.

My Journey & Academic Background
B.Tech Computer Science 2025
`;

export const SAMPLE_COMPANY_JD = `Role: Java Full Stack Software Engineer (SDE-1)
Company: Razorpay / CloudScale FinTech

Mandatory Qualifications:
- Strong proficiency in Java, Spring Boot, Spring Security, Hibernate / JPA, and MySQL.
- Hands-on experience building RESTful APIs and React + TypeScript frontend applications.
- Familiarity with Docker, CI/CD pipelines (GitHub Actions), Redis caching, and Unit Testing (JUnit).
- Understanding of Microservices architecture, System Design, and AWS cloud deployment.
- Bachelor's degree in Computer Science or 0-2 years of experience building scalable production systems.`;

export function profileToTailoredContent(profile, sectionOrderOverride) {
  const level = profile?.experienceLevel || 'STUDENT_FRESHER';
  const defaultOrder =
    level === 'STUDENT_FRESHER'
      ? ['SUMMARY', 'TECHNICAL_SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS', 'LANGUAGES']
      : ['SUMMARY', 'EXPERIENCE', 'TECHNICAL_SKILLS', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS', 'ACHIEVEMENTS', 'LANGUAGES'];

  const order = sectionOrderOverride?.length
    ? sectionOrderOverride
    : profile?.sectionOrder?.length
    ? profile.sectionOrder
    : defaultOrder;

  return {
    personalInfo: profile?.personalInfo || DEFAULT_GUEST_PROFILE.personalInfo,
    summaryText: profile?.summaryText || '',
    sectionOrder: order,
    technicalSkills: profile?.technicalSkills || [],
    experience: profile?.experience || [],
    projects: profile?.projects || [],
    education: profile?.education || [],
    certifications: profile?.certifications || [],
    achievements: profile?.achievements || [],
    languages: profile?.languages || [],
  };
}
