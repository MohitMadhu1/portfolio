/**
 * Source of truth for Mohit Jignesh Madhu's CV and portfolio metadata.
 * Every visible CV string on the 3D planet and `/resume` reads from this file.
 */

export type ExperienceEntry = {
  id: string;
  role: string;
  organization: string;
  organizationUrl?: string;
  period: string;
  location: string;
  bullets: string[];
  bonusBullet?: string;
  techTags: string[];
};

export type ProjectEntry = {
  id: string;
  name: string;
  subtitle: string;
  year: number;
  stack: string[];
  repo?: string;
  demo?: string;
  bullets: string[];
};

export type PublicationEntry = {
  id: string;
  title: string;
  venue: string;
  role: string;
  bullets: string[];
};

export type ResponsibilityEntry = {
  id: string;
  role: string;
  organization: string;
  period: string;
  location?: string;
  bullets: string[];
};

export type SkillCategory = {
  id: string;
  label: string;
  items: string[];
};

export type AchievementEntry = {
  id: string;
  title: string;
  description: string;
  link?: string;
};

export const CV = {
  identity: {
    name: 'Mohit Jignesh Madhu',
    shortName: 'Mohit Madhu',
    phone: '+91 9316012928',
    email: 'mohitmadhu29@gmail.com',
    linkedin: 'https://www.linkedin.com/in/mohit-madhu-01919732a/',
    linkedinDisplay: 'linkedin.com/in/mohit-madhu-01919732a',
    github: 'https://github.com/MohitMadhu1',
    githubDisplay: 'github.com/MohitMadhu1',
    githubUser: 'MohitMadhu1',
    leetcode: 'https://leetcode.com/u/Mohit_Madhu/',
    leetcodeDisplay: 'leetcode.com/u/Mohit_Madhu',
    location: 'IIIT Sri City · Andhra Pradesh · India',
    tagline: 'Software engineer · HCI researcher · IIIT Sri City',
    now: 'Software Engineer Intern at BCC Media Network · Placement Coordinator, IIIT Sri City',
    resumePdfPath: '/resume/Mohit_Madhu_CV.pdf',
  },
  careerObjective:
    'Computer Science undergraduate at IIIT Sri City (CGPA 9.59/10) with hands on experience building full stack web applications, scalable backend services, and LLM powered systems, backed by peer reviewed research. Seeking a Software Engineer role where I can design reliable, scalable software, write clean production quality code, and apply strong fundamentals in data structures, algorithms, databases, and system design to products that real users depend on.',
  education: {
    institution: 'Indian Institute of Information Technology (IIIT) Sri City',
    shortInstitution: 'IIIT Sri City',
    location: 'Chittoor, Andhra Pradesh',
    degree: 'Bachelor of Technology in Computer Science and Engineering',
    cgpa: '9.59/10',
    period: '2024 – 2028',
    coursework: [
      'Data Structures',
      'Algorithms',
      'OOP',
      'DBMS',
      'Operating Systems',
      'Computer Networks',
      'AI',
      'Machine Learning',
      'Stochastic Models',
    ],
  },
  experience: [
    {
      id: 'bcc',
      role: 'Software Engineer Intern',
      organization: 'BCC Media Network',
      organizationUrl: 'https://www.linkedin.com/company/bccmedianetwork/',
      period: 'October 2026 – Present',
      location: 'Remote',
      bullets: [
        'Built team workspaces with roles, invites, shared assets, and credit limits per member across 4 services.',
        'Created BCC Pitwall, a dashboard tracking 83 social accounts, and cut its page data by 71% (10.3 MB to 3 MB).',
        'Reduced transcription of 2 hour recordings from 16 minutes to under 5 by running Whisper on parallel chunks.',
      ],
      bonusBullet:
        'Shipped one click account switching across the web app, FastAPI backend, and MCP server.',
      techTags: ['Next.js', 'FastAPI', 'Supabase', 'MCP'],
    },
    {
      id: 'behooked',
      role: 'Full Stack Intern',
      organization: 'BeHooked.ai',
      organizationUrl: 'https://www.linkedin.com/company/behookedai/',
      period: 'August 2026 – October 2026',
      location: 'Remote',
      bullets: [
        'Revamped the BeHooked dashboard on a new design system, delivering 10+ responsive pages in Next.js.',
        'Developed the frontend for 4 video tools, including a caption editor and a podcast clipper.',
        'Added 3 AI models for image, video, and speech, and connected Clerk sign in and Razorpay billing.',
      ],
      techTags: ['React', 'Next.js', 'Responsive'],
    },
    {
      id: 'hcilab',
      role: 'Research Intern',
      organization: 'HCI Lab IIITS',
      organizationUrl: 'https://www.linkedin.com/company/hci-lab-iiits/',
      period: 'March 2025 – Present',
      location: 'Chittoor, Andhra Pradesh',
      bullets: [
        'Designing the data pipeline for a DRDO funded training system, syncing 5 sensor streams such as ECG and EMG.',
        'Rebuilt an AI voice coach backend for rehab in Node.js, cutting reply time from 16 seconds to 0.5 with streaming.',
        'Wrote the LLM chatbot backend for Tirumala AR to answer visitor questions in real time using their context.',
        'Published 2 papers (ACM CHI, IEEE ISMAR) in collaboration with the University of Bremen.',
      ],
      techTags: ['Node.js', 'LLMs', 'WebSockets', 'XR'],
    },
  ] satisfies ExperienceEntry[],
  projects: [
    {
      id: 'antiraging',
      name: 'AntiRAGing',
      subtitle: 'Codebase Onboarding Tool',
      year: 2026,
      stack: ['Next.js', 'FastAPI', 'Celery', 'LangGraph', 'PostgreSQL', 'pgvector', 'Redis'],
      repo: 'https://github.com/MohitMadhu1/AntiRAGing/',
      demo: 'https://antiraging.vercel.app',
      bullets: [
        'Created a tool that turns any GitHub repository into an onboarding guide and answers questions about its code.',
        'Lowered embedding API calls by ~95% by sending code chunks in batches and caching repeated ones.',
        'Implemented GitHub OAuth, live progress over SSE, and code parsing for 5 languages with Tree Sitter.',
      ],
    },
    {
      id: 'mockback',
      name: 'MockBack',
      subtitle: 'AI Mock API Server',
      year: 2026,
      stack: ['Next.js', 'NestJS', 'FastAPI', 'PostgreSQL', 'Redis', 'Docker', 'LangChain'],
      repo: 'https://github.com/MohitMadhu1/MockBack',
      demo: 'https://mock-back.vercel.app',
      bullets: [
        'Built a mock API server that turns a plain English description into a live API in under 5 seconds.',
        'Split the system into 3 services (NestJS, FastAPI, Next.js) and ran them together with Docker Compose.',
        'Simulated JWT login, latency, and error rates, with data stored in Redis and request logs shown live.',
      ],
    },
    {
      id: 'gnn',
      name: 'Temporal Glitch Detection in Gameplay Video',
      subtitle: 'Finding Glitches in Gameplay Video',
      year: 2026,
      stack: ['PyTorch', 'PyTorch Geometric', 'DINOv2', 'scikit-learn'],
      bullets: [
        'Designed a graph attention network on DINOv2 features to detect 5 types of glitches in gameplay video.',
        'Reached 0.91 AUROC and 84% balanced accuracy on 1,500 clips using 5 fold cross validation.',
        'Raised AUROC from 0.84 to 0.90 by adding 17 motion features, keeping the model at 125K parameters.',
      ],
    },
    {
      id: 'billbhai',
      name: 'BillBhai',
      subtitle: 'Retail POS and Billing System',
      year: 2026,
      stack: ['React', 'Node.js', 'Express.js', 'TypeScript', 'MySQL', 'JWT', 'Jest'],
      repo: 'https://github.com/IIIT-Sricity-FSD-2024-2028/44_BillBhai',
      bullets: [
        'Built a full stack POS handling orders, billing, inventory, deliveries, and returns for 7 user roles.',
        'Designed a TypeScript Express.js REST API with 70+ endpoints, JWT auth, RBAC, and Zod validation.',
        'Created a React frontend of 17 pages, including a cashier POS and admin analytics dashboards.',
      ],
    },
  ] satisfies ProjectEntry[],
  publications: [
    {
      id: 'chi2026',
      title:
        'A Study in Transparent Adaptation and Joint-Level Feedback for Unsupervised Upper-Limb Rehabilitation',
      venue: 'ACM CHI 2026 (Poster)',
      role: 'First Author',
      bullets: [
        'Published as first author at ACM CHI 2026, the top HCI venue, and presented as a poster.',
        'Proposed XR Rehab, an adaptive XR rehab system evaluated over 21 participants and 58 sessions.',
      ],
    },
    {
      id: 'ismar2025',
      title: 'Towards a Modular XR Platform for Personalized Upper Limb Rehab',
      venue: 'IEEE ISMAR 2025 (Adjunct · IEEE Xplore)',
      role: 'Second Author',
      bullets: [
        'Published as second author at IEEE ISMAR 2025 (Adjunct), a leading AR/VR venue, on IEEE Xplore.',
        'Proposed a modular XR rehab platform with a tolerance adaptation algorithm for personalized therapy.',
      ],
    },
  ] satisfies PublicationEntry[],
  achievements: [
    {
      id: 'agentica',
      title: '4th Place, Agentica Hackathon (Unstop)',
      description: 'Abhisarga 2025, IIIT Sri City; led a 5 member team.',
    },
    {
      id: 'leetcode',
      title: 'LeetCode: 1,650 Contest Rating',
      description: 'Solved 100+ problems with a contest rating of 1,650.',
      link: 'https://leetcode.com/u/Mohit_Madhu/',
    },
    {
      id: 'gcp',
      title: 'Google Cloud Study Jams 2025',
      description:
        'Earned 19 skill badges and the Generative AI badge in Google Cloud Study Jams 2025.',
    },
  ] satisfies AchievementEntry[],
  positions: [
    {
      id: 'tnp',
      role: 'Placement Coordinator',
      organization: 'Training and Placement Cell, IIIT Sri City',
      period: 'September 2026 – Present',
      location: 'Chittoor, Andhra Pradesh',
      bullets: [
        'Liaise between students, the placement cell, and recruiters for the 2026–27 placement season.',
        'Manage placement drive logistics, scheduling, and communication with the student batch.',
      ],
    },
    {
      id: 'matrix',
      role: 'AI/ML Core Member',
      organization: 'MATRIX, The Data Science Club, IIIT Sri City',
      period: 'September 2025 – August 2026',
      location: 'Chittoor, Andhra Pradesh',
      bullets: [
        'Speaker for the ML team at a 2 day Introduction to Data Science workshop for students.',
      ],
    },
    {
      id: 'gdg',
      role: 'XR Core Member',
      organization: 'Google Developer Groups (GDG) on Campus, IIIT Sri City',
      period: 'September 2025 – August 2026',
      location: 'Chittoor, Andhra Pradesh',
      bullets: [
        "Built and shared Unity based XR projects with student developers in the chapter's XR track.",
      ],
    },
  ] satisfies ResponsibilityEntry[],
  skills: [
    {
      id: 'languages',
      label: 'Languages',
      items: ['Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C#', 'SQL', 'HTML/CSS'],
    },
    {
      id: 'backend',
      label: 'Backend',
      items: [
        'Node.js',
        'Express.js',
        'NestJS',
        'Django',
        'Django REST Framework',
        'FastAPI',
        'REST APIs',
        'WebSockets',
        'Celery',
        'OAuth',
        'JWT',
        'SSE',
      ],
    },
    {
      id: 'frontend',
      label: 'Frontend',
      items: ['React', 'Next.js', 'Redux Toolkit', 'Tailwind CSS'],
    },
    {
      id: 'databases',
      label: 'Databases',
      items: ['PostgreSQL', 'MySQL', 'Supabase', 'Redis', 'pgvector', 'ChromaDB', 'FAISS'],
    },
    {
      id: 'aiml',
      label: 'AI/ML',
      items: [
        'LangChain',
        'LangGraph',
        'Hugging Face',
        'RAG',
        'MCP',
        'PyTorch',
        'PyTorch Geometric',
        'scikit-learn',
        'NumPy',
        'Pandas',
      ],
    },
    {
      id: 'cloud',
      label: 'Cloud & DevOps',
      items: [
        'Google Cloud Platform (GCP)',
        'AWS',
        'Docker',
        'Linux',
        'Git',
        'GitHub',
        'GitHub Actions',
        'Vercel',
        'Render',
      ],
    },
    {
      id: 'tools',
      label: 'Tools',
      items: ['Jest', 'Vitest', 'Swagger', 'VS Code', 'Claude Code', 'Unity', 'OpenXR'],
    },
  ] satisfies SkillCategory[],
  credits: 'Designed and built by Mohit Madhu · Next.js · three.js · lots of chai',
} as const;
