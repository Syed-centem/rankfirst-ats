export const LAYOUT_SKELETONS = [
  { id: 1, key: 'ivy-classic', name: 'Classic Single-Column Ivy League', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 99 },
  { id: 2, key: 'left-sidebar', name: 'Modern Left-Sidebar (30/70 Split)', layoutType: 'Two-Column Modern', atsBadge: 'A Greenhouse/Lever Safe', defaultAtsScore: 93 },
  { id: 3, key: 'right-sidebar', name: 'Right-Sidebar Technical Spec (70/30)', layoutType: 'Two-Column Modern', atsBadge: 'A Greenhouse/Lever Safe', defaultAtsScore: 94 },
  { id: 4, key: 'top-banner', name: 'Top-Banner Executive Header', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 98 },
  { id: 5, key: 'compact-grid', name: 'Compact High-Density Engineering Grid', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 97 },
  { id: 6, key: 'editorial-serif', name: 'Centered Editorial Serif', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 99 },
  { id: 7, key: 'timeline-track', name: 'Timeline Milestone Track', layoutType: 'Two-Column Modern', atsBadge: 'B+ Direct/Human Review', defaultAtsScore: 90 },
  { id: 8, key: 'split-two-tier', name: 'Split-Header Two-Tier Matrix', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 97 },
  { id: 9, key: 'swiss-minimal', name: 'Swiss Minimalist Whitespace', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 98 },
  { id: 10, key: 'academic-cv', name: 'Federal / Academic CV Extended', layoutType: 'Single-Column (Max ATS)', atsBadge: 'A+ Workday/Taleo Safe', defaultAtsScore: 99 },
];

export const CAREER_CATEGORIES = [
  'All (100+)',
  'Software Engineering & Tech',
  'Fresher, Campus & Internships',
  'Business, Finance & Consulting',
  'Product, Design & Creative',
  'Executive, Management & Operations',
  'Healthcare, Legal & Academic Research',
];

const CATEGORY_SPECS = [
  {
    category: 'Software Engineering & Tech',
    shortTag: 'Tech & SDE',
    names: [
      'FAANG Apex SDE', 'Distributed Systems Spec', 'Spring Boot Microservice', 'React & Next.js Pro',
      'Principal Architect Grid', 'Cloud DevOps Pipeline', 'Kubernetes SRE Matrix', 'AI & ML Engineer Core',
      'LLM Research Stack', 'Data Engineering Lakehouse', 'Full-Stack Velocity', 'Platform Infra Minimal',
      'Cybersecurity AppSec Pro', 'Rust & Go Systems', 'Backend Latency Clean', 'GraphQL API Craft',
      'Android & Kotlin Native', 'iOS SwiftUI Craft', 'Embedded Firmware Spec', 'FinTech Core Ledger',
      'High-Frequency Quant', 'QA Automation SDET', 'Blockchain Protocol Dev', 'Big Tech New Grad SDE',
      '2027 Semantic Top Tech'
    ],
    skeletons: [1, 5, 8, 2, 3, 5, 8, 3, 1, 5, 2, 9, 4, 5, 1, 8, 2, 3, 5, 4, 6, 8, 3, 1, 4],
    accents: ['#2563EB', '#0F172A', '#059669', '#4F46E5', '#1D4ED8', '#0284C7', '#0F766E', '#7C3AED'],
    fonts: ['Inter', 'Roboto', 'IBM Plex Sans', 'JetBrains Mono', 'Source Sans 3', 'Plus Jakarta Sans'],
    highlight: 'GitHub/LeetCode & Tech Stack Matrix'
  },
  {
    category: 'Fresher, Campus & Internships',
    shortTag: 'Fresher & Campus',
    names: [
      'Campus Placement Prime', 'B.Tech NIT/IIT Standard', 'Summer Intern Fast-Track', 'First-Job CS Graduate',
      'Hackathon Winner Showcase', 'Capstone Project Spotlight', 'Zero-Experience ATS Boost', 'Off-Campus SDE Referral',
      'GATE & Honors Scholar', 'MCA & BCA Tech Ready', 'Spring Intern Clean', 'Full-Stack Bootcamp Grad',
      'Open-Source Contributor', 'Competitive Coder Spec', 'CGPA Honors Highlight', 'Campus Club Lead',
      'Data Analyst Fresher', 'Cloud Trainee Associate', 'MBA Intern Foundation', 'Early Career Catalyst'
    ],
    skeletons: [1, 8, 5, 1, 4, 2, 7, 9, 6, 8, 1, 2, 3, 5, 1, 4, 8, 5, 6, 9],
    accents: ['#4F46E5', '#0D9488', '#2563EB', '#1E293B', '#059669', '#6366F1'],
    fonts: ['Inter', 'Lato', 'Source Sans 3', 'Plus Jakarta Sans', 'DM Sans'],
    highlight: 'Education, CGPA & Capstone Projects Top'
  },
  {
    category: 'Business, Finance & Consulting',
    shortTag: 'Finance & Consulting',
    names: [
      'Wall Street Investment Banking', 'McKinsey Structured Brief', 'Deloitte Strategy Classic', 'Private Equity Deal Sheet',
      'Corporate FP&A Ledger', 'Venture Capital Analyst', 'Management Consulting Ivy', 'CFA Charterholder Serif',
      'Risk & Compliance Audit', 'Commercial Banking Pro', 'M&A Advisory Clean', 'FinOps & Treasury',
      'Actuarial Precision Grid', 'Supply Chain Analyst', 'Big Four Assurance'
    ],
    skeletons: [1, 6, 1, 9, 6, 1, 6, 4, 1, 9, 6, 8, 1, 4, 6],
    accents: ['#1E293B', '#0F172A', '#334155', '#1E3A8A', '#064E3B'],
    fonts: ['Merriweather', 'Playfair Display', 'Lora', 'Source Sans 3', 'Inter'],
    highlight: 'Ultra-Clean Enterprise Workday/Taleo Safe'
  },
  {
    category: 'Product, Design & Creative',
    shortTag: 'Product & Creative',
    names: [
      'Senior Product Manager', 'UX/UI Systems Designer', 'Growth PM Metrics', 'Design Systems Lead',
      'Technical PM Bridge', 'Founder & 0-to-1 Builder', 'Product Marketing Studio', 'UX Researcher Narrative',
      'Brand & Editorial Lead', 'Mobile Product Craft', 'AI Product Strategist', 'Developer Advocate',
      'Content & SEO Strategist', 'Motion & Interactive UI', 'Portfolio Showcase Grid'
    ],
    skeletons: [4, 2, 8, 7, 3, 4, 9, 2, 6, 7, 4, 3, 9, 2, 7],
    accents: ['#7C3AED', '#DB2777', '#0284C7', '#4F46E5', '#EA580C', '#0D9488'],
    fonts: ['Plus Jakarta Sans', 'Outfit', 'DM Sans', 'Merriweather', 'Lato'],
    highlight: 'Portfolio Links, KPI Outcomes & Narrative'
  },
  {
    category: 'Executive, Management & Operations',
    shortTag: 'Executive & Ops',
    names: [
      'VP Engineering Authority', 'Chief Technology Officer', 'Director of Product', 'Program Manager PMO',
      'Scrum & Agile Coach', 'RevOps & GTM Executive', 'Operations Director', 'Chief of Staff Brief',
      'Enterprise Account Exec', 'Customer Success VP', 'People Ops & HRBP', 'Boardroom Leadership',
      'Global Delivery Head', 'Transformation Lead', 'Strategy & M&A Exec'
    ],
    skeletons: [4, 6, 4, 1, 8, 4, 9, 6, 4, 2, 9, 6, 4, 7, 1],
    accents: ['#0F172A', '#1E3A8A', '#78350F', '#111827', '#312E81'],
    fonts: ['Lora', 'Merriweather', 'Inter', 'Source Sans 3', 'Lato'],
    highlight: 'Executive Summary Banner & KPI Blocks'
  },
  {
    category: 'Healthcare, Legal & Academic Research',
    shortTag: 'Academic & Research',
    names: [
      'PhD Research Curriculum Vitae', 'Postdoc Grant & Patents', 'Medical Residency ERAS', 'Clinical Trials & Biostat',
      'Corporate Counsel Legal', 'Patent Attorney Spec', 'University Faculty CV', 'Public Policy Fellow',
      'Biotech Lab Director', 'Federal GS-Series CV'
    ],
    skeletons: [10, 10, 1, 10, 6, 1, 10, 6, 10, 10],
    accents: ['#1E293B', '#065F46', '#1E40AF', '#374151', '#4C1D95'],
    fonts: ['Merriweather', 'Lora', 'Playfair Display', 'IBM Plex Sans', 'Inter'],
    highlight: 'Publications, Licensure & Academic Track'
  }
];

function buildTemplatesRegistry() {
  const list = [];
  let counter = 1;

  for (const spec of CATEGORY_SPECS) {
    spec.names.forEach((name, idx) => {
      const code = `TPL-${String(counter).padStart(2, '0')}`;
      const skeletonId = spec.skeletons[idx % spec.skeletons.length];
      const skeleton = LAYOUT_SKELETONS.find((s) => s.id === skeletonId) || LAYOUT_SKELETONS[0];
      const accentColor = spec.accents[(idx + counter) % spec.accents.length];
      const fontFamily = spec.fonts[(idx + Math.floor(counter / 3)) % spec.fonts.length];
      const density = skeletonId === 5 || skeletonId === 8 ? 'compact' : skeletonId === 9 ? 'spacious' : 'balanced';
      const headerAlign = skeletonId === 6 ? 'center' : 'left';
      const dividerStyle =
        skeletonId === 4
          ? 'left-bar'
          : skeletonId === 6
          ? 'double'
          : skeletonId === 9
          ? 'minimal'
          : skeletonId === 5
          ? 'thick'
          : 'thin';
      const tagStyle =
        skeletonId === 2 || skeletonId === 3 || skeletonId === 5 || skeletonId === 7
          ? 'pills'
          : skeletonId === 8
          ? 'grid'
          : 'inline';

      list.push({
        id: counter,
        templateCode: code,
        name,
        category: spec.category,
        shortCategory: spec.shortTag,
        skeleton: skeleton.id,
        skeletonKey: skeleton.key,
        skeletonName: skeleton.name,
        layoutType: skeleton.layoutType,
        atsBadge: skeleton.atsBadge,
        atsCompatibilityScore: Math.max(88, Math.min(100, skeleton.defaultAtsScore - (idx % 3 === 2 ? 1 : 0))),
        recommendedFor: spec.highlight,
        fontFamily,
        accentColor,
        headerAlign,
        dividerStyle,
        tagStyle,
        density,
        layoutConfigJson: JSON.stringify({
          skeleton: skeleton.id,
          skeletonKey: skeleton.key,
          headerAlign,
          dividerStyle,
          tagStyle,
          density,
          sectionHeaderCase: 'upper',
        }),
      });
      counter += 1;
    });
  }
  return list;
}

export const TEMPLATES_REGISTRY = buildTemplatesRegistry();

export function findTemplatePreset(templateOrCodeOrId) {
  if (!templateOrCodeOrId) return TEMPLATES_REGISTRY[0];
  if (typeof templateOrCodeOrId === 'object') {
    const byCode = TEMPLATES_REGISTRY.find((t) => t.templateCode === templateOrCodeOrId.templateCode);
    if (byCode) {
      return {
        ...byCode,
        ...templateOrCodeOrId,
        skeleton: byCode.skeleton,
        skeletonKey: byCode.skeletonKey,
        skeletonName: byCode.skeletonName,
        layoutType: byCode.layoutType,
        atsBadge: byCode.atsBadge,
        tagStyle: byCode.tagStyle,
        dividerStyle: byCode.dividerStyle,
      };
    }
    const byId = TEMPLATES_REGISTRY.find((t) => Number(t.id) === Number(templateOrCodeOrId.id));
    if (byId) return { ...byId, ...templateOrCodeOrId };
    return { ...TEMPLATES_REGISTRY[0], ...templateOrCodeOrId };
  }
  return (
    TEMPLATES_REGISTRY.find(
      (t) => t.templateCode === templateOrCodeOrId || Number(t.id) === Number(templateOrCodeOrId)
    ) || TEMPLATES_REGISTRY[0]
  );
}
