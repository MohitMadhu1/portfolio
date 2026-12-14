import { ZONES } from './zones';

/**
 * The CV's sections, in walking order. Each spans one or more zones, so a visitor always
 * knows which part of the CV they are in ("Experience · 2 of 4") and when a new one starts.
 */
export type Section = { id: string; title: string; blurb: string; zones: string[] };

export const SECTIONS: Section[] = [
  { id: 'intro', title: 'Hello', blurb: 'Who I am', zones: ['hello-street'] },
  { id: 'education', title: 'Education', blurb: 'Where I study', zones: ['campus-quad'] },
  {
    id: 'experience',
    title: 'Experience',
    blurb: 'Two internships and a research lab',
    zones: ['broadcast-circuit', 'page-yard', 'xr-lab'],
  },
  { id: 'projects', title: 'Projects', blurb: 'Things I built on my own', zones: ['project-district'] },
  { id: 'research', title: 'Research', blurb: 'Published papers', zones: ['paper-hall'] },
  { id: 'skills', title: 'Skills', blurb: 'My toolkit', zones: ['toolbox-market'] },
  { id: 'achievements', title: 'Achievements', blurb: 'Wins and rankings', zones: ['trophy-plaza'] },
  { id: 'leadership', title: 'Campus roles', blurb: 'Roles and community', zones: ['club-street'] },
  { id: 'contact', title: 'Contact', blurb: 'Say hi', zones: ['lighthouse-point'] },
];

export type SectionPlace = { section: Section; number: number; part: number; parts: number };

/** Which section a zone belongs to, and its place within it. */
export function sectionForZone(zoneIndex: number): SectionPlace {
  const id = ZONES[zoneIndex]?.id;
  const i = Math.max(0, SECTIONS.findIndex((s) => s.zones.includes(id)));
  const section = SECTIONS[i];
  return { section, number: i + 1, part: section.zones.indexOf(id) + 1, parts: section.zones.length };
}
