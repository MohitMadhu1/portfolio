import { PLANET_CIRCUMFERENCE, ZONES, type Beat, type Zone } from '@/content/zones';
import { STOPS, type Card, type CardShape, gardenBeds } from '@/content/cards';

export type RevealPhase = 'dormant' | 'rise' | 'present' | 'read' | 'behind';

export type RevealState = {
  phase: RevealPhase;
  /** 0..1 progress within the active phase */
  t: number;
  /** 0..1 overall reveal visibility factor (0 when dormant, 1 when present/read/behind) */
  reveal: number;
  distance: number;
};

export type ResolvedBeat = {
  id: string;
  s: number;
  zoneIndex: number;
  subZoneId?: string;
  beat: Beat;
};

const degToS = (deg: number): number => (deg / 360) * PLANET_CIRCUMFERENCE;

/**
 * Computes reveal phase and normalized progress `t` strictly from road distance `objectS - s`.
 * Positive distance = ahead of the character.
 */
export function phaseFor(objectS: number, s: number): RevealState {
  const distance = objectS - s;
  if (distance > 16) {
    return { phase: 'dormant', t: 0, reveal: 0, distance };
  }
  if (distance > 9) {
    const t = Math.max(0, Math.min(1, (16 - distance) / 7));
    return { phase: 'rise', t, reveal: t, distance };
  }
  if (distance > 3) {
    const t = Math.max(0, Math.min(1, (9 - distance) / 6));
    return { phase: 'present', t, reveal: 1, distance };
  }
  if (distance >= -1) {
    const t = Math.max(0, Math.min(1, (3 - distance) / 4));
    return { phase: 'read', t, reveal: 1, distance };
  }
  // shrink away once passed so nothing sits between the camera and the boy
  const t = Math.max(0, Math.min(1, (-1 - distance) / 2));
  return { phase: 'behind', t, reveal: 1 - t, distance };
}

export function resolveZoneBeats(zone: Zone): ResolvedBeat[] {
  const out: ResolvedBeat[] = zone.beats.map((beat) => ({
    id: beat.id,
    s: zone.startS + beat.u * zone.lengthS,
    zoneIndex: zone.index,
    beat,
  }));

  if (zone.subZones) {
    for (const sub of zone.subZones) {
      const subStart = degToS(sub.arcStartDeg);
      const subLen = degToS(sub.arcEndDeg - sub.arcStartDeg);
      for (const beat of sub.beats) {
        out.push({
          id: beat.id,
          s: subStart + beat.u * subLen,
          zoneIndex: zone.index,
          subZoneId: sub.id,
          beat,
        });
      }
    }
  }

  return out.sort((a, b) => a.s - b.s);
}

export const ALL_BEATS: ResolvedBeat[] = ZONES.flatMap(resolveZoneBeats).sort((a, b) => a.s - b.s);

/**
 * World objects are staged this far beyond the point where their info is read,
 * so the graphic sits in clear view ahead of the boy instead of beside the camera.
 */
export const STAGE_LEAD = 5;

/** Beat types that are drawn as an object in the street (the rest live on the HUD). */
export const STAGED_TYPES = new Set(['sign', 'stat', 'post', 'exhibit']);

/** Floating voxel word gates are retired: the area title names each zone now. */
export const RETIRED_TYPES = new Set(['blockTitle']);

/**
 * The one beat in focus: the next beat at or just behind the walker, if it is close.
 * Only this beat is staged in the world and shown in the dialogue box.
 */
export function activeBeatAt(s: number): ResolvedBeat | null {
  for (const b of ALL_BEATS) {
    if (RETIRED_TYPES.has(b.beat.type)) continue;
    if (b.s >= s - 1.2) return b.s - s <= 12 ? b : null;
  }
  return null;
}

/** Where walking settles to read: the landmarks (cards), in road order. */
export type ReadStop = { id: string; s: number; label: string };
const readStops = (): ReadStop[] => READ_STOPS;

export function findNearestReadStop(
  s: number,
  maxDistance = Infinity,
  /** Stops to ignore, e.g. gems already opened, so walking on is never held back. */
  skip: readonly string[] = [],
): { stop: ReadStop; distance: number } | null {
  let best: ReadStop | null = null;
  let bestAbs = Infinity;
  for (const stop of readStops()) {
    if (skip.includes(stop.id)) continue;
    const abs = Math.abs(stop.s - s);
    if (abs < bestAbs) {
      bestAbs = abs;
      best = stop;
    }
  }
  if (!best || bestAbs > maxDistance) return null;
  return { stop: best, distance: best.s - s };
}

export function nextReadStopS(s: number): number {
  const eps = 0.25;
  for (const stop of readStops()) {
    if (stop.s > s + eps) return stop.s;
  }
  return PLANET_CIRCUMFERENCE;
}

export function prevReadStopS(s: number): number {
  const eps = 0.25;
  const stops = readStops();
  for (let i = stops.length - 1; i >= 0; i -= 1) {
    if (stops[i].s < s - eps) return stops[i].s;
  }
  return 0;
}

// ------------------------------------------------------------------ landmarks
/**
 * The stops you walk up to. Each is a letter of one or more cards (pages) from
 * `content/cards`; a zone has one or two, spread evenly through it.
 */
export type LandmarkKind = CardShape;

export type LandmarkItem = {
  id: string;
  zoneIndex: number;
  /** Where it stands along the road. */
  s: number;
  /** How close (m along the road) counts as standing at it. */
  reach: number;
  /** The object drawn at the roadside: its first page's shape. */
  kind: LandmarkKind;
  /** The letter's name, e.g. "Projects". */
  label: string;
  /** Its pages, read one scroll at a time. */
  cards: Card[];
};

export const LANDMARKS_BY_ZONE: LandmarkItem[][] = ZONES.map((zone) => {
  const stops = STOPS[zone.id] ?? [];
  // a short lead-in first, so the area title and Mohit's line play before the letter opens
  const lead = Math.min(4, zone.lengthS * 0.2);
  const gap = (zone.lengthS - lead) / Math.max(1, stops.length);
  return stops.map((stop, i) => ({
    id: stop.id,
    zoneIndex: zone.index,
    s: zone.startS + lead + gap * (i + 0.45),
    reach: Math.min(1.6, gap * 0.3),
    kind: stop.cards[0].shape,
    label: stop.label,
    cards: stop.cards,
  }));
});

export const LANDMARKS: LandmarkItem[] = LANDMARKS_BY_ZONE.flat();

/** A stop's object stands this far down the road from where you stop to read, so it is in view. */
export const STOP_STAGE = 2.6;

/** Stops alternate sides through a zone, so neighbours never stack. */
export const landmarkSide = (l: LandmarkItem): 'L' | 'R' =>
  LANDMARKS_BY_ZONE[l.zoneIndex].indexOf(l) % 2 ? 'L' : 'R';

/** A garden stop's flower beds: one per page, both sides of the road just past the stop. */
export function gardenBedAt(l: LandmarkItem, page: number): { s: number; side: -1 | 1 } {
  return { s: l.s + 5.4 + Math.floor(page / 2) * 3, side: page % 2 ? -1 : 1 };
}

/** Stretches of roadside kept clear of street props: each stop, and each flower bed. */
export const LANDMARK_CLEARINGS: { s: number; side: -1 | 1; radius: number }[] = LANDMARKS.flatMap((l) => {
  const side = landmarkSide(l) === 'L' ? -1 : 1;
  // from where you stand to just past the prop, so nothing parks in the shot
  const stop = { s: l.s + STOP_STAGE / 2, side: side as -1 | 1, radius: STOP_STAGE / 2 + 2.2 };
  if (l.kind !== 'garden') return [stop];
  return [stop, ...gardenBeds(l.cards).map((_, i) => ({ ...gardenBedAt(l, i), radius: 2.2 }))];
});
export const LANDMARK_BY_ID = new Map(LANDMARKS.map((l) => [l.id, l]));

/** The landmark Mohit is standing at, if any. */
export function nearestLandmark(s: number): LandmarkItem | null {
  let best: LandmarkItem | null = null;
  let bestD = Infinity;
  for (const l of LANDMARKS) {
    const d = Math.abs(l.s - s);
    if (d <= l.reach && d < bestD) {
      best = l;
      bestD = d;
    }
  }
  return best;
}

/** The stops as reading spots, in road order (defined after LANDMARKS). */
export const READ_STOPS: ReadStop[] = LANDMARKS.map((l) => ({ id: l.id, s: l.s, label: l.label }));
