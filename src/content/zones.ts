import { CV } from './cv';

export const PLANET_RADIUS = 40;
export const PLANET_CIRCUMFERENCE = 2 * Math.PI * PLANET_RADIUS;
export const METRES_PER_DEGREE = PLANET_CIRCUMFERENCE / 360;

export type Palette = {
  skyTop: string;
  skyHorizon: string;
  ground: string;
  road: string;
  accent: string;
  shadowTint: string;
  lineTint?: string;
  night: number; // 0..1
};

export type BeatType =
  | 'blockTitle'
  | 'sign'
  | 'roadPaint'
  | 'orbiters'
  | 'bubble'
  | 'stat'
  | 'post'
  | 'exhibit'
  | 'moment'
  | 'accessory'
  | 'charm';

export type BeatPlacement = {
  side: 'L' | 'R' | 'over' | 'road' | 'sky' | 'head';
  lateral?: number;
  height?: number;
  yaw?: number;
};

export type Beat = {
  id: string;
  u: number; // 0..1 within the zone (or sub-zone)
  type: BeatType;
  text?: string[];
  placement?: BeatPlacement;
  anim?:
    | 'assemble'
    | 'rise'
    | 'flip'
    | 'unroll'
    | 'type'
    | 'paint'
    | 'build'
    | 'emit'
    | 'dock'
    | 'custom';
  sfx?: string;
  readStop?: boolean;
  camera?: 'swing' | 'craneUp' | 'lowHero';
  characterClip?: string;
  link?: string;
  /** Several labelled links, shown as buttons on the item's card. */
  links?: { label: string; href: string }[];
};

export type SubZone = {
  id: string;
  title: string;
  arcStartDeg: number;
  arcEndDeg: number;
  accent: string;
  skyTop: string;
  skyHorizon: string;
  beats: Beat[];
};

export type Zone = {
  id: string;
  index: number;
  title: string;
  cvSection: string;
  arcStartDeg: number;
  arcEndDeg: number;
  startS: number;
  lengthS: number;
  subZones?: SubZone[];
  palette: Palette;
  footstep: string;
  particles: string;
  music: { stems: string[] };
  bed: string;
  stinger: string;
  accessory: string;
  charm: string;
  beats: Beat[];
};

const degToS = (deg: number): number => (deg / 360) * PLANET_CIRCUMFERENCE;

/**
 * The lap, in walking metres per area, in walking order. Experience streets and the walk into
 * Projects are kept short so no stretch between two letters drags; the total is one lap.
 */
const LAP: [string, number][] = [
  ['hello-street', 16],
  ['campus-quad', 22],
  ['broadcast-circuit', 13],
  ['page-yard', 20],
  ['xr-lab', 10],
  ['project-district', 37],
  ['paper-hall', 23],
  ['toolbox-market', 22],
  ['trophy-plaza', 22],
  ['club-street', 22],
  ['lighthouse-point', 18],
];
const LAP_SCALE = 360 / LAP.reduce((t, [, m]) => t + m, 0);
const NEW_DEG = new Map<string, [number, number]>();
{
  let d = 0;
  for (const [id, m] of LAP) {
    NEW_DEG.set(id, [d, d + m * LAP_SCALE]);
    d += m * LAP_SCALE;
  }
}
/** Where an area sits on the lap now. */
const place = (id: string) => {
  const [a, b] = NEW_DEG.get(id)!;
  return { arcStartDeg: a, arcEndDeg: b, startS: degToS(a), lengthS: degToS(b - a) };
};

// Sub-areas and a few props are still written in the planet's original layout degrees.
// `arc` maps such a degree into its area's place on the lap now.
const OLD_DEG: [string, number, number][] = [
  ['hello-street', 0, 20],
  ['campus-quad', 20, 48],
  ['broadcast-circuit', 48, 82],
  ['page-yard', 82, 110],
  ['xr-lab', 110, 144],
  ['project-district', 172, 232],
  ['paper-hall', 232, 260],
  ['trophy-plaza', 260, 286],
  ['toolbox-market', 286, 314],
  ['club-street', 314, 340],
  ['lighthouse-point', 340, 360],
];
/** Maps a degree in the original layout to its place on the planet now. */
export const arc = (deg: number): number => {
  const hit = OLD_DEG.find(([, a, b]) => deg >= a && deg <= b) ?? OLD_DEG[OLD_DEG.length - 1];
  const [id, a, b] = hit;
  const [na, nb] = NEW_DEG.get(id)!;
  return na + ((deg - a) / (b - a)) * (nb - na);
};

export const ZONES: Zone[] = [
  {
    id: 'hello-street',
    index: 0,
    title: 'Hello Street',
    cvSection: 'Intro & Career Objective',
    ...place('hello-street'),
    palette: {
      skyTop: '#7FC8FF',
      skyHorizon: '#FFE3B8',
      ground: '#E9DCC6',
      road: '#6F7380',
      accent: '#FF5A1F',
      shadowTint: '#7A5C8E',
      night: 0,
    },
    footstep: 'concrete',
    particles: 'dawn-motes',
    music: { stems: ['hello-guitar', 'hello-shaker'] },
    bed: 'hello-bed',
    stinger: 'hello-stinger',
    accessory: 'headphones',
    charm: 'chai-cup',
    beats: [
      {
        id: 'z01.start',
        u: 0.0,
        type: 'roadPaint',
        text: ['START →'],
        placement: { side: 'road' },
        anim: 'paint',
      },
      {
        id: 'z01.title',
        u: 0.18,
        type: 'blockTitle',
        text: ['MOHIT', 'JIGNESH MADHU'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z01.location',
        u: 0.25,
        type: 'sign',
        text: [CV.identity.location],
        placement: { side: 'R', lateral: 3, height: 2.6 },
        anim: 'rise',
      },
      {
        id: 'z01.shirts',
        u: 0.32,
        type: 'sign',
        text: ['FULL-STACK', 'BACKEND', 'LLM SYSTEMS'],
        placement: { side: 'R', lateral: 5, height: 2.2 },
        anim: 'custom',
      },
      {
        id: 'z01.chai',
        u: 0.45,
        type: 'sign',
        text: ["Today's special: CS undergrad, IIIT Sri City"],
        placement: { side: 'R', lateral: 4 },
        anim: 'flip',
        readStop: true,
      },
      {
        id: 'z01.cgpa-teaser',
        u: 0.58,
        type: 'stat',
        text: ['9.59', 'CGPA / 10'],
        placement: { side: 'R', lateral: 4, height: 1.2 },
        anim: 'build',
      },
      {
        id: 'z01.now',
        u: 0.62,
        type: 'sign',
        text: [`Now: ${CV.identity.now}`],
        placement: { side: 'R', lateral: 5 },
        anim: 'rise',
      },
      {
        id: 'z01.seeking',
        u: 0.7,
        type: 'sign',
        text: ['Seeking: Software Engineer roles'],
        placement: { side: 'L', lateral: 6, height: 3 },
        anim: 'unroll',
        readStop: true,
      },
      {
        id: 'z01.orbiters',
        u: 0.92,
        type: 'orbiters',
        text: ['DSA', 'ALGORITHMS', 'DATABASES', 'SYSTEM DESIGN'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'campus-quad',
    index: 1,
    title: 'Campus Quad',
    cvSection: 'Education',
    ...place('campus-quad'),
    palette: {
      skyTop: '#9AD7FF',
      skyHorizon: '#FFF6E0',
      ground: '#D9C59B',
      road: '#C8B98F',
      accent: '#00B894',
      shadowTint: '#5F6E8C',
      night: 0,
    },
    footstep: 'paving',
    particles: 'leaves',
    music: { stems: ['campus-piano'] },
    bed: 'campus-bed',
    stinger: 'campus-stinger',
    accessory: 'grad-cap',
    charm: 'tiny-grad-cap',
    beats: [
      {
        id: 'z02.years',
        u: 0.05,
        type: 'roadPaint',
        text: ['2024 → 2028'],
        placement: { side: 'road' },
        anim: 'paint',
      },
      {
        id: 'z02.title',
        u: 0.1,
        type: 'blockTitle',
        text: ['IIIT SRI CITY'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z02.location-plate',
        u: 0.18,
        type: 'sign',
        text: ['Indian Institute of Information Technology · Chittoor, Andhra Pradesh'],
        placement: { side: 'over', height: 4 },
        anim: 'rise',
      },
      {
        id: 'z02.degree',
        u: 0.3,
        type: 'sign',
        text: ['B.Tech, Computer Science and Engineering'],
        placement: { side: 'L', lateral: 5 },
        anim: 'type',
        readStop: true,
      },
      {
        id: 'z02.cgpa',
        u: 0.45,
        type: 'stat',
        text: ['9.59', 'CGPA out of 10'],
        placement: { side: 'R', lateral: 7 },
        anim: 'build',
        readStop: true,
        camera: 'craneUp',
      },
      {
        id: 'z02.coursework',
        u: 0.6,
        type: 'orbiters',
        text: ['COURSEWORK', ...CV.education.coursework],
        placement: { side: 'R', lateral: 4 },
        anim: 'dock',
        readStop: true,
      },
      {
        id: 'z02.clock',
        u: 0.88,
        type: 'sign',
        text: ['Class of 2028'],
        placement: { side: 'R', lateral: 12 },
        anim: 'custom',
      },
    ],
  },
  {
    id: 'broadcast-circuit',
    index: 2,
    title: 'Broadcast Circuit',
    cvSection: 'Experience: BCC Media Network',
    ...place('broadcast-circuit'),
    palette: {
      skyTop: '#FF9A5A',
      skyHorizon: '#FFE0A3',
      ground: '#B8BDC7',
      road: '#5A5F6B',
      accent: '#E10600',
      shadowTint: '#4B3F6B',
      night: 0.1,
    },
    footstep: 'asphalt',
    particles: 'none',
    music: { stems: ['bcc-synth-bass', 'bcc-bleeps'] },
    bed: 'bcc-bed',
    stinger: 'bcc-stinger',
    accessory: 'broadcast-headset',
    charm: 'on-air-mic',
    beats: [
      {
        id: 'z03.post',
        u: 0.03,
        type: 'post',
        text: ['SOFTWARE ENGINEER INTERN', 'BCC MEDIA NETWORK', 'OCT 2026 TO NOW · REMOTE'],
        placement: { side: 'R', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z03.dates',
        u: 0.05,
        type: 'roadPaint',
        text: ['OCT 2026 → NOW'],
        placement: { side: 'road' },
        anim: 'paint',
      },
      {
        id: 'z03.title',
        u: 0.1,
        type: 'blockTitle',
        text: ['BCC MEDIA NETWORK'],
        placement: { side: 'L', lateral: 9, height: 9 },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z03.workspaces',
        u: 0.2,
        type: 'exhibit',
        text: ['TEAM WORKSPACES', 'ROLES', 'INVITES', 'CREDIT LIMITS', 'SHARED TEAM LIBRARY'],
        placement: { side: 'R', lateral: 6 },
        readStop: true,
      },
      {
        id: 'z03.switching',
        u: 0.38,
        type: 'exhibit',
        text: ['ONE-CLICK ACCOUNT SWITCHING', 'WEB APP', 'FASTAPI BACKEND', 'MCP SERVER'],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z03.broadcast-moment',
        u: 0.45,
        type: 'moment',
        text: ['LIVE · MOHIT · SOFTWARE ENGINEER INTERN'],
        placement: { side: 'L', lateral: 6 },
        camera: 'swing',
      },
      {
        id: 'z03.story-mode',
        u: 0.6,
        type: 'exhibit',
        text: ['STORY MODE · 6 STEPS, REDESIGNED'],
        placement: { side: 'road' },
        readStop: true,
      },
      {
        id: 'z03.media-loading',
        u: 0.7,
        type: 'sign',
        text: ['MEDIA LOADING: FASTER'],
        placement: { side: 'L', lateral: 5 },
        anim: 'custom',
      },
      {
        id: 'z03.pitwall',
        u: 0.82,
        type: 'exhibit',
        text: [
          'BCC PITWALL',
          '24H',
          '7D',
          '30D',
          'F1-style ranking of Instagram and YouTube accounts',
        ],
        placement: { side: 'R', lateral: 8 },
        readStop: true,
      },
      {
        id: 'z03.orbiters',
        u: 0.92,
        type: 'orbiters',
        text: ['FastAPI', 'MCP', 'Web app'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'page-yard',
    index: 3,
    title: 'Page Yard',
    cvSection: 'Experience: BeHooked.ai',
    ...place('page-yard'),
    palette: {
      skyTop: '#FF9BB8',
      skyHorizon: '#FFE8D6',
      ground: '#D9CFC4',
      road: '#8A837C',
      accent: '#FF2E63',
      shadowTint: '#6A4E7E',
      night: 0,
    },
    footstep: 'gravel',
    particles: 'sparks',
    music: { stems: ['yard-percussion'] },
    bed: 'yard-bed',
    stinger: 'yard-stinger',
    accessory: 'hard-hat',
    charm: 'tiny-hard-hat',
    beats: [
      {
        id: 'z04.post',
        u: 0.03,
        type: 'post',
        text: ['FULL STACK SOFTWARE DEVELOPER INTERN', 'BEHOOKED.AI', 'AUG TO OCT 2026 · REMOTE'],
        placement: { side: 'R', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z04.dates',
        u: 0.06,
        type: 'roadPaint',
        text: ['AUG → OCT 2026'],
        placement: { side: 'road' },
        anim: 'paint',
      },
      {
        id: 'z04.title',
        u: 0.12,
        type: 'blockTitle',
        text: ['BEHOOKED.AI'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z04.pages',
        u: 0.25,
        type: 'stat',
        text: ['10+', 'PAGES BUILT', 'Full revamp of the BeHooked web platform'],
        placement: { side: 'L', lateral: 6 },
        anim: 'build',
        readStop: true,
      },
      {
        id: 'z04.facade-flip',
        u: 0.46,
        type: 'moment',
        placement: { side: 'L', lateral: 6 },
        camera: 'craneUp',
      },
      {
        id: 'z04.models',
        u: 0.5,
        type: 'exhibit',
        text: ['3 NEW AI MODELS IN THE PRODUCTION PIPELINE'],
        placement: { side: 'R', lateral: 6 },
        readStop: true,
      },
      {
        id: 'z04.internal',
        u: 0.72,
        type: 'exhibit',
        text: ['2 INTERNAL APPS · WORKFLOWS OPTIMISED'],
        placement: { side: 'R', lateral: 4 },
        readStop: true,
      },
      {
        id: 'z04.orbiters',
        u: 0.85,
        type: 'orbiters',
        text: ['React', 'Next.js', 'Responsive'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'xr-lab',
    index: 4,
    title: 'XR Lab',
    cvSection: 'Experience: HCI Lab IIITS',
    ...place('xr-lab'),
    palette: {
      skyTop: '#120B3A',
      skyHorizon: '#4A23A8',
      ground: '#3B3486',
      road: '#2A2660',
      accent: '#2EF2FF',
      shadowTint: '#1A1440',
      night: 0.75,
    },
    footstep: 'grating',
    particles: 'fireflies',
    music: { stems: ['xr-pad', 'xr-arp'] },
    bed: 'xr-bed',
    stinger: 'xr-stinger',
    accessory: 'vr-headset',
    charm: 'vr-goggles',
    beats: [
      {
        id: 'z05.post',
        u: 0.03,
        type: 'post',
        text: ['RESEARCH INTERN', 'HCI LAB · IIIT SRI CITY', 'MAR 2025 → PRESENT · CHITTOOR, AP'],
        placement: { side: 'R', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z05.dates',
        u: 0.06,
        type: 'roadPaint',
        text: ['MAR 2025 → NOW'],
        placement: { side: 'road' },
        anim: 'paint',
      },
      {
        id: 'z05.title',
        u: 0.1,
        type: 'blockTitle',
        text: ['HCI LAB'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z05.board',
        u: 0.18,
        type: 'sign',
        text: ['Backend + LLM integration for 3 XR projects'],
        placement: { side: 'R', lateral: 4 },
        anim: 'type',
      },
      {
        id: 'z05.tirumala',
        u: 0.28,
        type: 'exhibit',
        text: ['TIRUMALA AR', 'LLM chatbot backend · real-time, context-aware answers'],
        placement: { side: 'L', lateral: 6 },
        readStop: true,
      },
      {
        id: 'z05.kiosk',
        u: 0.36,
        type: 'exhibit',
        text: ['Where do I go next?', 'Straight ahead: Surgery XR.'],
        placement: { side: 'R', lateral: 4 },
      },
      {
        id: 'z05.surgery',
        u: 0.46,
        type: 'exhibit',
        text: ['SURGERY XR'],
        placement: { side: 'R', lateral: 6 },
        readStop: true,
      },
      {
        id: 'z05.rehab',
        u: 0.6,
        type: 'stat',
        text: ['10+', 'XR REHAB', 'rehab gestures recognised', 'ADAPTIVE TOLERANCE'],
        placement: { side: 'L', lateral: 7 },
        readStop: true,
      },
      {
        id: 'z05.bubble',
        u: 0.7,
        type: 'bubble',
        text: ['My hands copy the gestures, look.'],
        placement: { side: 'head' },
      },
      {
        id: 'z05.bremen',
        u: 0.86,
        type: 'sign',
        text: ['2 papers with the University of Bremen'],
        placement: { side: 'R', lateral: 3 },
        anim: 'rise',
        readStop: true,
      },
      {
        id: 'z05.orbiters',
        u: 0.92,
        type: 'orbiters',
        text: ['LLMs', 'Backend', 'Unity', 'XR'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'project-district',
    index: 5,
    title: 'Project District',
    cvSection: 'Projects',
    ...place('project-district'),
    palette: {
      skyTop: '#43C6F5',
      skyHorizon: '#D9F7FF',
      ground: '#E8DCC4',
      road: '#6E6A78',
      accent: '#0F9BD8',
      shadowTint: '#5A4E78',
      night: 0,
    },
    footstep: 'paving',
    particles: 'stars-7c',
    music: { stems: ['proj-lofi', 'proj-per-stop'] },
    bed: 'proj-bed',
    stinger: 'proj-stinger',
    accessory: 'laptop-sleeves',
    charm: 'project-cubes',
    beats: [
      {
        id: 'z07.commit-garden',
        u: 0.02,
        type: 'exhibit',
        text: ['COMMIT GARDEN'],
        placement: { side: 'L', lateral: 4 },
      },
    ],
    subZones: [
      {
        id: '7a-repo-library',
        title: 'Repo Library · AntiRAGing',
        arcStartDeg: arc(172),
        arcEndDeg: arc(187),
        accent: '#0F9BD8',
        skyTop: '#43C6F5',
        skyHorizon: '#D9F7FF',
        beats: [
          {
            id: 'z07a.title',
            u: 0.08,
            type: 'blockTitle',
            text: ['ANTIRAGING'],
            placement: { side: 'L', lateral: 6, height: 6 },
            anim: 'assemble',
          },
          {
            id: 'z07a.desc',
            u: 0.16,
            type: 'sign',
            text: ['Codebase onboarding agent: a guide for any GitHub repo, using RAG'],
            placement: { side: 'R', lateral: 4 },
            anim: 'rise',
            readStop: true,
          },
          {
            id: 'z07a.machines',
            u: 0.32,
            type: 'exhibit',
            text: ['TREE-SITTER CHUNKING', 'CELERY + REDIS WORKERS', 'PGVECTOR HYBRID RETRIEVAL'],
            placement: { side: 'L', lateral: 5 },
          },
          {
            id: 'z07a.stat',
            u: 0.5,
            type: 'stat',
            text: ['95%', 'fewer embedding API calls'],
            placement: { side: 'R', lateral: 6 },
            anim: 'build',
            readStop: true,
          },
          {
            id: 'z07a.press',
            u: 0.65,
            type: 'sign',
            text: ['GitHub OAuth · real-time SSE streaming · grounded Q&A'],
            placement: { side: 'L', lateral: 4 },
            anim: 'type',
          },
          {
            id: 'z07a.orbiters',
            u: 0.8,
            type: 'orbiters',
            text: CV.projects[0].stack,
            anim: 'emit',
          },
          {
            id: 'z07a.repo',
            u: 0.9,
            type: 'exhibit',
            text: ['VIEW CODE →'],
            placement: { side: 'R', lateral: 3 },
            link: CV.projects[0].repo,
          },
          {
            id: 'z07a.demo',
            u: 0.94,
            type: 'exhibit',
            text: ['LIVE DEMO →'],
            placement: { side: 'R', lateral: 4.5 },
            link: CV.projects[0].demo,
          },
        ],
      },
      {
        id: '7b-echo-factory',
        title: 'Echo Factory · MockBack',
        arcStartDeg: arc(187),
        arcEndDeg: arc(202),
        accent: '#7C5CFF',
        skyTop: '#B9A8FF',
        skyHorizon: '#F1ECFF',
        beats: [
          {
            id: 'z07b.title',
            u: 0.05,
            type: 'blockTitle',
            text: ['MOCKBACK'],
            placement: { side: 'L', lateral: 6, height: 6 },
            anim: 'assemble',
          },
          {
            id: 'z07b.desc',
            u: 0.12,
            type: 'sign',
            text: ['AI mock API server: plain English in, live stateful REST API out'],
            placement: { side: 'R', lateral: 4 },
            anim: 'rise',
            readStop: true,
          },
          {
            id: 'z07b.bubble',
            u: 0.22,
            type: 'bubble',
            text: ['I need a users API with login.'],
            placement: { side: 'head' },
          },
          {
            id: 'z07b.machines',
            u: 0.35,
            type: 'exhibit',
            text: ['NESTJS', 'FASTAPI', 'NEXT.JS', '3-SERVICE BACKEND · DOCKER COMPOSE'],
            placement: { side: 'L', lateral: 6 },
          },
          {
            id: 'z07b.stat',
            u: 0.5,
            type: 'stat',
            text: ['< 5 s', 'from plain English to a live mock API'],
            placement: { side: 'R', lateral: 6 },
            anim: 'build',
            readStop: true,
          },
          {
            id: 'z07b.output',
            u: 0.62,
            type: 'sign',
            text: ['GET /users 200 · POST /login 200'],
            placement: { side: 'over', height: 3 },
          },
          {
            id: 'z07b.dials',
            u: 0.7,
            type: 'exhibit',
            text: ['JWT AUTH', 'LATENCY', 'ERROR RATE', 'LIVE SSE LOGS'],
            placement: { side: 'R', lateral: 4 },
          },
          {
            id: 'z07b.orbiters',
            u: 0.82,
            type: 'orbiters',
            text: CV.projects[1].stack,
            anim: 'emit',
          },
          {
            id: 'z07b.repo',
            u: 0.9,
            type: 'exhibit',
            text: ['VIEW CODE →'],
            placement: { side: 'R', lateral: 3 },
            link: CV.projects[1].repo,
          },
          {
            id: 'z07b.demo',
            u: 0.94,
            type: 'exhibit',
            text: ['LIVE DEMO →'],
            placement: { side: 'R', lateral: 4.5 },
            link: CV.projects[1].demo,
          },
        ],
      },
      {
        id: '7c-graph-observatory',
        title: 'Graph Observatory · Gameplay Glitch Detection',
        arcStartDeg: arc(202),
        arcEndDeg: arc(217),
        accent: '#B28CFF',
        skyTop: '#05061A',
        skyHorizon: '#1D2A6B',
        beats: [
          {
            id: 'z07c.title',
            u: 0.05,
            type: 'blockTitle',
            text: ['GRAPH OBSERVATORY'],
            placement: { side: 'L', lateral: 6, height: 6 },
            anim: 'assemble',
          },
          {
            id: 'z07c.desc',
            u: 0.12,
            type: 'sign',
            text: ['Finding glitches in gameplay video with a graph attention network'],
            placement: { side: 'R', lateral: 4 },
            anim: 'rise',
            readStop: true,
          },
          {
            id: 'z07c.constellation',
            u: 0.25,
            type: 'stat',
            text: ['5', 'GLITCH TYPES', 'found in gameplay video'],
            placement: { side: 'L', lateral: 6 },
            camera: 'craneUp',
            readStop: true,
          },
          {
            id: 'z07c.detector',
            u: 0.4,
            type: 'sign',
            text: ['Graph attention network on DINOv2 features'],
            placement: { side: 'L', lateral: 5 },
          },
          {
            id: 'z07c.auc',
            u: 0.5,
            type: 'stat',
            text: ['0.91', 'AUROC, with 84% balanced accuracy'],
            placement: { side: 'R', lateral: 6 },
            anim: 'build',
            readStop: true,
          },
          {
            id: 'z07c.study',
            u: 0.62,
            type: 'sign',
            text: ['17 motion features raised AUROC from 0.84 to 0.90'],
            placement: { side: 'L', lateral: 4 },
            anim: 'type',
          },
          {
            id: 'z07c.mmc',
            u: 0.72,
            type: 'stat',
            text: ['1,500', 'clips, 5 fold cross validation'],
            placement: { side: 'R', lateral: 5 },
            anim: 'build',
          },
          {
            id: 'z07c.stamp',
            u: 0.8,
            type: 'exhibit',
            text: ['CLEAN', 'GLITCH'],
            placement: { side: 'over', height: 3 },
          },
          {
            id: 'z07c.orbiters',
            u: 0.88,
            type: 'orbiters',
            text: ['PyTorch', 'PyG', 'DINOv2', 'GATv2'],
            anim: 'emit',
          },
        ],
      },
      {
        id: '7d-billbhai-bazaar',
        title: 'BillBhai Bazaar · BillBhai',
        arcStartDeg: arc(217),
        arcEndDeg: arc(232),
        accent: '#2F9E44',
        skyTop: '#8FE3B0',
        skyHorizon: '#F4FFE8',
        beats: [
          {
            id: 'z07d.title',
            u: 0.05,
            type: 'blockTitle',
            text: ['BILLBHAI'],
            placement: { side: 'L', lateral: 6, height: 6 },
            anim: 'assemble',
          },
          {
            id: 'z07d.desc',
            u: 0.12,
            type: 'sign',
            text: ['Retail POS and billing: orders, billing, inventory, deliveries, returns'],
            placement: { side: 'L', lateral: 4 },
            anim: 'rise',
            readStop: true,
          },
          {
            id: 'z07d.roles',
            u: 0.25,
            type: 'stat',
            text: ['7', 'user roles'],
            placement: { side: 'R', lateral: 5 },
            anim: 'build',
            readStop: true,
          },
          {
            id: 'z07d.receipt',
            u: 0.4,
            type: 'stat',
            text: ['70+', 'JWT AUTH · RBAC · ZOD VALIDATION'],
            placement: { side: 'road' },
            anim: 'build',
          },
          {
            id: 'z07d.pages',
            u: 0.55,
            type: 'sign',
            text: ['17 PAGES', 'CASHIER POS', 'ADMIN ANALYTICS'],
            placement: { side: 'L', lateral: 5 },
            anim: 'rise',
          },
          {
            id: 'z07d.orbiters',
            u: 0.82,
            type: 'orbiters',
            text: CV.projects[3].stack,
            anim: 'emit',
          },
          {
            id: 'z07d.repo',
            u: 0.92,
            type: 'exhibit',
            text: ['VIEW CODE →'],
            placement: { side: 'R', lateral: 3 },
            link: CV.projects[3].repo,
          },
        ],
      },
    ],
  },
  {
    id: 'paper-hall',
    index: 6,
    title: 'Paper Hall',
    cvSection: 'Publications',
    ...place('paper-hall'),
    palette: {
      skyTop: '#FFB38A',
      skyHorizon: '#FFF1DA',
      ground: '#CFC6B4',
      road: '#E3DCCD',
      accent: '#D14D72',
      shadowTint: '#7D6A8A',
      night: 0,
    },
    footstep: 'marble',
    particles: 'feathers',
    music: { stems: ['paper-strings', 'paper-choir'] },
    bed: 'paper-bed',
    stinger: 'paper-stinger',
    accessory: 'reading-glasses-book',
    charm: 'scroll',
    beats: [
      {
        id: 'z08.title',
        u: 0.05,
        type: 'blockTitle',
        text: ['PUBLICATIONS'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z08.chi-banner',
        u: 0.15,
        type: 'sign',
        text: [CV.publications[0].title],
        placement: { side: 'L', lateral: 8, height: 8 },
        anim: 'unroll',
        readStop: true,
        camera: 'swing',
      },
      {
        id: 'z08.chi-meta',
        u: 0.22,
        type: 'sign',
        text: ['ACM CHI 2026 · FIRST AUTHOR · POSTER'],
        placement: { side: 'L', lateral: 4 },
        anim: 'rise',
      },
      {
        id: 'z08.stats',
        u: 0.32,
        type: 'stat',
        text: ['21', 'participants', '58', 'sessions'],
        placement: { side: 'L', lateral: 5 },
        anim: 'build',
        readStop: true,
      },
      {
        id: 'z08.chi-easel',
        u: 0.42,
        type: 'sign',
        text: ['XR Rehab: an adaptive XR rehabilitation system'],
        placement: { side: 'R', lateral: 4 },
        anim: 'flip',
      },
      {
        id: 'z08.ismar-banner',
        u: 0.55,
        type: 'sign',
        text: [CV.publications[1].title],
        placement: { side: 'R', lateral: 8, height: 7 },
        anim: 'unroll',
        readStop: true,
      },
      {
        id: 'z08.ismar-meta',
        u: 0.62,
        type: 'sign',
        text: ['IEEE ISMAR 2025 (ADJUNCT) · CO-AUTHOR · IEEE XPLORE'],
        placement: { side: 'R', lateral: 4 },
        anim: 'rise',
      },
      {
        id: 'z08.ismar-desc',
        u: 0.7,
        type: 'sign',
        text: ['Modular XR rehab with a tolerance adaptation algorithm'],
        placement: { side: 'L', lateral: 4 },
        anim: 'type',
      },
      {
        id: 'z08.bremen',
        u: 0.8,
        type: 'sign',
        text: [
          'SRI CITY, INDIA',
          'BREMEN, GERMANY',
          'In collaboration with the University of Bremen',
        ],
        placement: { side: 'R', lateral: 3 },
        readStop: true,
      },
      {
        id: 'z08.bubble',
        u: 0.88,
        type: 'bubble',
        text: ["First author at CHI. Still can't believe it."],
        placement: { side: 'head' },
      },
    ],
  },
  {
    id: 'toolbox-market',
    index: 7,
    title: 'Toolbox Market',
    cvSection: 'Technical Skills',
    ...place('toolbox-market'),
    palette: {
      skyTop: '#4FB0C6',
      skyHorizon: '#E9F7F2',
      ground: '#C9C2B4',
      road: '#A68B6B',
      accent: '#3DDC97',
      shadowTint: '#3F5A6E',
      night: 0,
    },
    footstep: 'boardwalk',
    particles: 'sawdust',
    music: { stems: ['market-marimba'] },
    bed: 'market-bed',
    stinger: 'market-stinger',
    accessory: 'tool-belt',
    charm: 'wrench',
    beats: [
      {
        id: 'z11.title',
        u: 0.04,
        type: 'blockTitle',
        text: ['TOOLBOX'],
        placement: { side: 'over' },
        anim: 'assemble',
      },
      {
        id: 'z11.languages',
        u: 0.1,
        type: 'sign',
        text: ['LANGUAGES', ...CV.skills[0].items],
        placement: { side: 'L', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.backend',
        u: 0.2,
        type: 'sign',
        text: ['BACKEND', ...CV.skills[1].items],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.frontend',
        u: 0.3,
        type: 'sign',
        text: ['FRONTEND', ...CV.skills[2].items],
        placement: { side: 'L', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.databases',
        u: 0.4,
        type: 'sign',
        text: ['DATABASES', ...CV.skills[3].items],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.aiml',
        u: 0.5,
        type: 'sign',
        text: ['AI / ML', ...CV.skills[4].items],
        placement: { side: 'L', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.cloud',
        u: 0.6,
        type: 'sign',
        text: ['CLOUD & DEVOPS', ...CV.skills[5].items],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.tools',
        u: 0.7,
        type: 'sign',
        text: ['TOOLS', ...CV.skills[6].items],
        placement: { side: 'L', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z11.tornado',
        u: 0.9,
        type: 'orbiters',
        text: CV.skills.flatMap((c) => c.items),
        camera: 'craneUp',
      },
    ],
  },
  {
    id: 'trophy-plaza',
    index: 8,
    title: 'Trophy Plaza',
    cvSection: 'Achievements & Certifications',
    ...place('trophy-plaza'),
    palette: {
      skyTop: '#FF7AC6',
      skyHorizon: '#FFE36E',
      ground: '#9D8CF5',
      road: '#C4B8FF',
      accent: '#C6FF3D',
      shadowTint: '#5A3E8C',
      night: 0,
    },
    footstep: 'tile',
    particles: 'confetti',
    music: { stems: ['trophy-brass', 'trophy-snare'] },
    bed: 'trophy-bed',
    stinger: 'trophy-stinger',
    accessory: 'medal',
    charm: 'trophy',
    beats: [
      {
        id: 'z09.title',
        u: 0.05,
        type: 'blockTitle',
        text: ['ACHIEVEMENTS'],
        placement: { side: 'R', lateral: 10 },
        anim: 'assemble',
      },
      {
        id: 'z09.hackathon',
        u: 0.18,
        type: 'stat',
        text: ['4TH', 'Agentica Hackathon (Unstop) · Abhisarga 2025 · IIIT Sri City'],
        placement: { side: 'R', lateral: 5 },
        anim: 'build',
        readStop: true,
        camera: 'lowHero',
        characterClip: 'podium_bow',
      },
      {
        id: 'z09.team',
        u: 0.26,
        type: 'sign',
        text: ['Led a 5-member team'],
        placement: { side: 'R', lateral: 4 },
      },
      {
        id: 'z09.leetcode',
        u: 0.4,
        type: 'stat',
        text: ['1,650', 'LeetCode contest rating'],
        placement: { side: 'L', lateral: 6 },
        anim: 'build',
        readStop: true,
        link: CV.identity.leetcode,
      },
      {
        id: 'z09.problems',
        u: 0.48,
        type: 'stat',
        text: ['100+', 'problems solved'],
        placement: { side: 'L', lateral: 4 },
        anim: 'build',
      },
      {
        id: 'z09.gcp',
        u: 0.62,
        type: 'stat',
        text: ['19', 'GOOGLE CLOUD STUDY JAMS 2025', 'GENERATIVE AI'],
        placement: { side: 'R', lateral: 7, height: 6 },
        readStop: true,
      },
      {
        id: 'z09.orbiters',
        u: 0.85,
        type: 'orbiters',
        text: ['4th', '1,650', '19 badges'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'club-street',
    index: 9,
    title: 'Club Street',
    cvSection: 'Positions of Responsibility',
    ...place('club-street'),
    palette: {
      skyTop: '#3B4BA8',
      skyHorizon: '#FFB36B',
      ground: '#D8CBB8',
      road: '#8A8177',
      accent: '#FF8A00',
      shadowTint: '#3E3A6E',
      night: 0.35,
    },
    footstep: 'paving',
    particles: 'glitter',
    music: { stems: ['club-snare', 'club-claps'] },
    bed: 'club-bed',
    stinger: 'club-stinger',
    accessory: 'lanyard-mic',
    charm: 'lanyard-badge',
    beats: [
      {
        id: 'z10.title',
        u: 0.04,
        type: 'blockTitle',
        text: ['CLUB STREET'],
        placement: { side: 'over' },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z10.tnp-post',
        u: 0.1,
        type: 'post',
        text: ['PLACEMENT COORDINATOR', 'TRAINING & PLACEMENT CELL', 'SEP 2026 TO NOW'],
        placement: { side: 'R', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z10.tnp-exhibit',
        u: 0.18,
        type: 'exhibit',
        text: [
          '2026 TO 27 PLACEMENT SEASON',
          'Drive logistics · scheduling · batch communication',
          'Students ↔ Placement cell ↔ Recruiters',
        ],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z10.matrix-post',
        u: 0.36,
        type: 'post',
        text: ['AI/ML CORE MEMBER', 'MATRIX · THE DATA SCIENCE CLUB', 'SEP 2025 → AUG 2026'],
        placement: { side: 'L', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z10.matrix-stage',
        u: 0.45,
        type: 'exhibit',
        text: ['Introduction to Data Science · 2-day workshop', 'ML team speaker'],
        placement: { side: 'L', lateral: 6 },
        readStop: true,
        camera: 'swing',
      },
      {
        id: 'z10.gdg-post',
        u: 0.68,
        type: 'post',
        text: ['XR CORE MEMBER', 'GDG ON CAMPUS · IIIT SRI CITY', 'SEP 2025 → AUG 2026'],
        placement: { side: 'R', lateral: 2.5 },
        anim: 'rise',
      },
      {
        id: 'z10.gdg-stall',
        u: 0.76,
        type: 'exhibit',
        text: ['XR TRACK', 'Built and shared Unity-based XR projects with student developers'],
        placement: { side: 'R', lateral: 5 },
        readStop: true,
      },
      {
        id: 'z10.orbiters',
        u: 0.9,
        type: 'orbiters',
        text: ['Leadership', 'Public speaking', 'Unity'],
        anim: 'emit',
      },
    ],
  },
  {
    id: 'lighthouse-point',
    index: 10,
    title: 'Lighthouse Point',
    cvSection: 'Contact',
    ...place('lighthouse-point'),
    palette: {
      skyTop: '#FF6F61',
      skyHorizon: '#FFC48A',
      ground: '#E9C98B',
      road: '#D9B97A',
      accent: '#2B6CFF',
      shadowTint: '#6A4C7E',
      night: 0.25,
    },
    footstep: 'sand',
    particles: 'sea-spray',
    music: { stems: ['lighthouse-ukulele', 'lighthouse-whistle'] },
    bed: 'lighthouse-bed',
    stinger: 'lighthouse-stinger',
    accessory: 'hood-up-postcard',
    charm: 'shell',
    beats: [
      {
        id: 'z12.title',
        u: 0.05,
        type: 'blockTitle',
        text: ['SAY HI'],
        placement: { side: 'L', lateral: 6 },
        anim: 'assemble',
        readStop: true,
      },
      {
        id: 'z12.mailbox',
        u: 0.3,
        type: 'exhibit',
        text: ['WRITE TO ME', CV.identity.email, CV.identity.phone],
        placement: { side: 'R', lateral: 4 },
        link: `mailto:${CV.identity.email}`,
      },
      {
        id: 'z12.boats',
        u: 0.42,
        type: 'exhibit',
        text: ['FIND ME ONLINE', 'Code, work history and contest ratings.'],
        placement: { side: 'L', lateral: 5 },
        readStop: true,
        links: [
          { label: 'LinkedIn', href: CV.identity.linkedin },
          { label: 'GitHub', href: CV.identity.github },
          { label: 'LeetCode', href: CV.identity.leetcode },
        ],
      },
      {
        id: 'z12.bottle',
        u: 0.58,
        type: 'exhibit',
        text: ['RÉSUMÉ (PDF)'],
        placement: { side: 'R', lateral: 3 },
        readStop: true,
        link: CV.identity.resumePdfPath,
      },
      {
        id: 'z12.bubble',
        u: 0.7,
        type: 'bubble',
        text: ["Thanks for walking with me. Let's build something."],
        placement: { side: 'head' },
        characterClip: 'wave',
      },
      { id: 'z12.outro', u: 0.9, type: 'moment' },
    ],
  },
];

export function zoneAtS(s: number): { zone: Zone; u: number } {
  const clamped = Math.max(0, Math.min(PLANET_CIRCUMFERENCE, s));
  for (const z of ZONES) {
    // compare with the next zone's own start: startS + lengthS can round past it
    const next = ZONES[z.index + 1];
    if (!next || clamped < next.startS) {
      const u = z.lengthS > 0 ? Math.max(0, Math.min(1, (clamped - z.startS) / z.lengthS)) : 0;
      return { zone: z, u };
    }
  }
  return { zone: ZONES[0], u: 0 };
}
