import { CV } from './cv';
import type { BrandId } from './brands';

/** The 3D marker a card stands in. */
export type CardShape = 'exhibit' | 'stat' | 'sign' | 'orbiters' | 'post' | 'project' | 'garden';

export type CardLink = { label: string; href: string };

/**
 * One thing to read at the roadside. Each card is a complete thought written for someone
 * who has never seen the CV: a headline, a sentence, then the number, details, tools and links.
 */
export type Card = {
  id: string;
  shape: CardShape;
  /** The word on the "Look" prompt and the card's corner tag. */
  label: string;
  /** Name in the card's coloured tag; defaults to the zone's place. */
  speaker?: string;
  /** Colour; defaults to the zone's accent. */
  accent?: string;
  title: string;
  text?: string;
  stat?: { value: string; caption: string };
  points?: string[];
  chips?: string[];
  /** Labelled rows of chips, e.g. skill groups; each row is also a flower bed in the garden. */
  groups?: { label: string; items: string[] }[];
  links?: CardLink[];
  /** A small status pill under the title, e.g. "Open to software engineer roles". */
  badge?: string;
  /** The opening card: a bigger greeting. */
  hero?: boolean;
  /** Dressed in this company's or project's own look, and the street with it. */
  brand?: BrandId;
};

const [bcc, behooked, hci] = CV.experience;
const [antiraging, mockback, gnn, billbhai] = CV.projects;
const [chi, ismar] = CV.publications;
const [, leetcode] = CV.achievements;
const id = CV.identity;

const projectLinks = (p: { demo?: string; repo?: string }): CardLink[] => [
  ...(p.demo ? [{ label: 'Live demo', href: p.demo }] : []),
  ...(p.repo ? [{ label: 'Code on GitHub', href: p.repo }] : []),
];

/** "October 2026 – Present" becomes "Oct 2026 to now": plain words, no dashes. */
const when = (period: string) =>
  period
    .replace(/(January|February|March|April|May|June|July|August|September|October|November|December)/g, (m) => m.slice(0, 3))
    .replace(' – Present', ' to now')
    .replace(' – ', ' to ');

/** One job as a single page: role, place and time, then what I did. */
const job = (
  e: (typeof CV.experience)[number],
  {
    statFrom,
    ...extra
  }: {
    id: string;
    label: string;
    speaker: string;
    stat?: Card['stat'];
    chips?: string[];
    statFrom?: number;
    brand: BrandId;
  },
): Card => ({
  shape: 'exhibit',
  title: e.role,
  // the bullet a stat was taken from is not repeated under it
  points: e.bullets.filter((_, i) => i !== statFrom).slice(0, 3),
  ...extra,
  // the dates sit where the kicker goes; the stamp already says which chapter this is
  label: when(e.period),
});

/**
 * Cards per zone id, in walking order. Kept short on purpose: a visitor gives this a couple
 * of minutes, so each street is one letter and each job or project is one page.
 */
export const CARDS: Record<string, Card[]> = {
  'hello-street': [
    {
      id: 'hello.about',
      shape: 'sign',
      label: 'About me',
      title: "Hi, I'm Mohit Madhu.",
      hero: true,
      badge: 'Open to software engineer roles',
      text: 'Computer science student at IIIT Sri City. I build full stack web apps, backend services and LLM tools, and I do HCI research.',
      points: [`Software Engineer Intern at ${bcc.organization}`, 'Placement Coordinator at IIIT Sri City', 'B.Tech CSE, class of 2028 (CGPA 9.59 / 10)'],
      links: [
        { label: 'Email me', href: `mailto:${id.email}` },
        { label: 'Résumé (PDF)', href: id.resumePdfPath },
      ],
    },
  ],

  'campus-quad': [
    {
      id: 'campus.degree',
      shape: 'stat',
      label: 'Degree · Andhra Pradesh',
      title: 'B.Tech in Computer Science and Engineering',
      stat: { value: '9.59', caption: 'CGPA out of 10' },
      chips: [...CV.education.coursework],
    },
  ],

  // the three jobs are one stop, one page each: the street dresses up as each company in turn
  'broadcast-circuit': [],

  'page-yard': [
    job(bcc, {
      id: 'job.bcc',
      label: 'Work',
      speaker: bcc.organization,
      chips: ['Next.js', 'FastAPI', 'Supabase', 'MCP server'],
      brand: 'bcc',
    }),
    job(behooked, {
      id: 'job.behooked',
      label: 'Work',
      speaker: behooked.organization,
      stat: { value: '10+', caption: 'responsive pages for the dashboard revamp, on a new design system' },
      statFrom: 0,
      chips: ['React', 'Next.js'],
      brand: 'behooked',
    }),
    job(hci, {
      id: 'job.hci',
      label: 'Research',
      speaker: 'The HCI Lab',
      stat: { value: '2', caption: 'papers with the University of Bremen (ACM CHI, IEEE ISMAR)' },
      chips: ['Node.js', 'LLMs', 'WebSockets', 'XR'],
      brand: 'hci',
    }),
  ],

  'xr-lab': [],


  'project-district': [antiraging, mockback, gnn, billbhai].map((pr, i) => ({
    id: `proj.${pr.id}`,
    shape: 'project' as const,
    // what kind of thing it is, rather than repeating the chapter's name
    label: ['AI agent · RAG', 'AI developer tool', 'Research project', 'Full-stack web app'][i],
    speaker: pr === gnn ? 'Glitch GNN' : pr.name,
    accent: ['#0F9BD8', '#7C5CFF', '#B28CFF', '#2F9E44'][i],
    title: pr.subtitle,
    // MockBack's "in under 5 seconds" is its stat, so it is not said twice
    text: pr.bullets[0].replace(/ in under 5 seconds\.$/, '.'),
    // each project's headline number; the bullet it came from is folded into the caption
    stat: [
      { value: '~95%', caption: 'fewer embedding API calls, by batching code chunks and caching repeats' },
      { value: '< 5 s', caption: 'from a one line prompt to a working endpoint' },
      { value: '0.91', caption: 'AUROC on 1,500 gameplay clips, with 84% balanced accuracy' },
      { value: '70+', caption: 'REST API endpoints, with JWT auth, RBAC and Zod validation' },
    ][i],
    points: [
      [pr.bullets[2]],
      [pr.bullets[1], pr.bullets[2]],
      [pr.bullets[2], 'Tested with 5 fold cross validation, on clips held out from training.'],
      [pr.bullets[2]],
    ][i],
    chips: pr.stack,
    links: projectLinks(pr),
    brand: (['antiraging', 'mockback', 'gnn', 'billbhai'] as const)[i],
  })),

  'paper-hall': [
    {
      id: 'paper.chi',
      shape: 'sign',
      label: 'ACM CHI 2026 · Poster',
      title: chi.title,
      text: 'First author, with the University of Bremen. CHI is the top venue for HCI research.',
      stat: { value: '21', caption: 'participants over 58 sessions in the user study' },
      points: ['Proposed XR Rehab, an adaptive XR rehab system.'],
      links: [{ label: 'Read the paper (ACM)', href: 'https://doi.org/10.1145/3772363.3799393' }],
    },
    {
      id: 'paper.ismar',
      shape: 'sign',
      label: 'IEEE ISMAR 2025 · Adjunct',
      title: ismar.title,
      text: 'Second author, with the HCI Lab at IIIT Sri City. Published on IEEE Xplore. ISMAR is a leading AR/VR venue.',
      points: [
        'Proposed a modular XR rehab platform that adapts to each patient.',
        'Mapped exercises from clinical guides to gestures you do in XR.',
        'Clinical experts reviewed the platform and gave positive feedback.',
      ],
      links: [{ label: 'Read the paper (PDF)', href: 'https://cgvr.informatik.uni-bremen.de/papers/rehab/Rehab.pdf' }],
    },
  ],

  'trophy-plaza': [
    {
      id: 'wins',
      shape: 'stat',
      label: 'Wins',
      title: 'A few wins',
      stat: { value: '4th', caption: 'at the Agentica Hackathon, leading a team of 5' },
      points: [
        'LeetCode: 1,650 contest rating, 100+ problems solved',
        'Google Cloud Study Jams 2025: 19 skill badges and the Generative AI badge',
      ],
      links: leetcode.link ? [{ label: 'LeetCode profile', href: leetcode.link }] : [],
    },
  ],

  'club-street': [
    {
      id: 'roles',
      shape: 'post',
      label: 'Roles',
      title: 'Roles on campus',
      points: CV.positions.map((p) => `${p.role}, ${p.organization.split(',')[0]} (${when(p.period)})`),
    },
  ],

  'toolbox-market': [
    { label: 'What I build with', ids: ['Languages', 'Backend', 'Frontend', 'Databases'] },
    { label: 'AI, cloud and tools', ids: ['AI/ML', 'Cloud & DevOps', 'Tools'] },
  ].map((pg, i) => ({
    id: `tools.${i + 1}`,
    shape: 'garden' as const,
    label: 'Toolkit',
    title: pg.label,
    groups: CV.skills.filter((sk) => pg.ids.includes(sk.label)).map((sk) => ({ label: sk.label, items: sk.items })),
  })),

  'lighthouse-point': [
    {
      id: 'contact',
      shape: 'exhibit',
      label: 'Open to software engineer roles',
      title: "Let's talk",
      text: 'Email is the quickest way to reach me.',
      points: [`Email: ${id.email}`, `Phone: ${id.phone}`],
      links: [
        { label: 'Email me', href: `mailto:${id.email}` },
        { label: 'LinkedIn', href: id.linkedin },
        { label: 'GitHub', href: id.github },
        { label: 'Résumé (PDF)', href: id.resumePdfPath },
      ],
    },
  ],
};

/** The garden's flower beds: one per skill group, blooming when its page is read. */
export function gardenBeds(cards: Card[]): { page: number; label: string; items: string[] }[] {
  return cards.flatMap((c, page) => (c.groups ?? []).map((g) => ({ page, ...g })));
}

// ------------------------------------------------------------------ stops
/**
 * A stop is one letter: its cards are read as pages, one scroll per page.
 * Each zone is one stop: one job, the degree, all four projects, both papers, and so on.
 */
export type Stop = { id: string; label: string; cards: Card[] };

const ZONE_LABEL: Record<string, string> = {
  'hello-street': 'Start here',
  'campus-quad': 'Education',
  'page-yard': 'Experience',
  'project-district': 'Projects',
  'paper-hall': 'Papers',
  'trophy-plaza': 'Wins',
  'club-street': 'Roles',
  'toolbox-market': 'Toolkit',
  'lighthouse-point': 'Say hi',
};

export const STOPS: Record<string, Stop[]> = Object.fromEntries(
  Object.entries(CARDS).map(([zoneId, cards]) => [
    zoneId,
    cards.length ? [{ id: `${zoneId}#1`, label: ZONE_LABEL[zoneId] ?? cards[0]?.label ?? 'Read', cards }] : [],
  ]),
);
