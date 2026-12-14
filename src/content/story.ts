/**
 * Per zone: the docked header (`place` + `sub`, the only place role and dates appear),
 * Mohit's one "why" line when you first arrive (never a fact the landmarks show), and
 * cutscene `lines`, used only to open the walk. Keep each line short: it is typed on screen.
 */
import { CV } from './cv';

export type CameraShot = 'swing' | 'craneUp' | 'lowHero' | 'flyby' | 'dolly';

export type Chapter = {
  zoneId: string;
  place: string;
  /** Header second line: role and dates, or what the zone holds. */
  sub: string;
  /** The organisation's page, linked from the header name. */
  url?: string;
  /** Said once on first arrival, without stopping the walk. */
  why?: string;
  /** Cutscene narration; only the first zone has one. */
  lines: string[];
  shot: CameraShot;
};

export const STORY: Chapter[] = [
  {
    zoneId: 'hello-street',
    place: 'Hello Street',
    sub: 'Software engineer · HCI researcher',
    lines: ["Hey, I'm Mohit. I'm a software engineer.", "This little planet is my CV. Walk with me."],
    shot: 'swing',
  },
  {
    zoneId: 'campus-quad',
    place: 'IIIT Sri City',
    sub: 'B.Tech CSE · 2024 to 2028',
    lines: [],
    shot: 'craneUp',
  },
  {
    zoneId: 'broadcast-circuit',
    place: 'BCC Media Network',
    sub: 'Software Engineer Intern · Oct 2026 to now',
    url: CV.experience[0].organizationUrl,
    lines: [],
    shot: 'swing',
  },
  {
    zoneId: 'page-yard',
    place: 'BeHooked.ai',
    sub: 'Full Stack Developer Intern · Aug to Oct 2026',
    url: CV.experience[1].organizationUrl,
    lines: [],
    shot: 'dolly',
  },
  {
    zoneId: 'xr-lab',
    place: 'The HCI Lab',
    sub: 'Research Intern · Mar 2025 to now',
    url: CV.experience[2].organizationUrl,
    lines: [],
    shot: 'lowHero',
  },
  {
    zoneId: 'project-district',
    place: 'Project District',
    sub: 'Side projects',
    lines: [],
    shot: 'craneUp',
  },
  {
    zoneId: 'paper-hall',
    place: 'Paper Hall',
    sub: 'Publications',
    lines: [],
    shot: 'dolly',
  },
  {
    zoneId: 'trophy-plaza',
    place: 'Trophy Plaza',
    sub: 'Achievements',
    lines: [],
    shot: 'lowHero',
  },
  {
    zoneId: 'club-street',
    place: 'Club Street',
    sub: 'Campus roles',
    lines: [],
    shot: 'flyby',
  },
  {
    zoneId: 'toolbox-market',
    place: 'Toolbox Market',
    sub: 'Skills',
    lines: [],
    shot: 'swing',
  },
  {
    zoneId: 'lighthouse-point',
    place: 'Lighthouse Point',
    sub: 'Contact',
    why: "That's everything so far. If you're hiring, I'd love to talk.",
    lines: [],
    shot: 'craneUp',
  },
];

export const CUTSCENE_SECONDS = 7.5;

export function chapterForZone(zoneId: string): Chapter | undefined {
  return STORY.find((c) => c.zoneId === zoneId);
}

/** Prologue, Chapter 1..10, Epilogue, in walk order. */
export function chapterLabel(zoneIndex: number, total: number): string {
  if (zoneIndex === 0) return 'Prologue';
  if (zoneIndex === total - 1) return 'Epilogue';
  return `Chapter ${zoneIndex}`;
}
