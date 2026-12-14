import { Color } from 'three';
import { PLANET_CIRCUMFERENCE, ZONES, type Zone } from '@/content/zones';
import { LANDMARK_CLEARINGS } from '@/experience/info/reveal';

/** One placed kit prop, in road coordinates (s along the road, lateral metres right of centre). */
export type Placement = {
  prop: string;
  s: number;
  lateral: number;
  yaw: number;
  scale: number;
  zone: number;
  tint: { wall: string; wall2: string; accent: string };
};

export type PolePoint = { s: number; lateral: number; side: 1 | -1; zone: number };

const HOUSES: Record<string, number> = { house_a: 5.2, house_b: 4.3, house_c: 5.6, house_d: 6.2 };

function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function mixHex(a: string, b: string, t: number): string {
  return `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
}

/** Wall colours per zone: muted, slightly tinted by the zone palette (Indian-town pastels by default). */
function wallPalette(zone: Zone): string[] {
  const base = ['#E9E1CF', '#D7E3DA', '#EBD3B0', '#CFD9E3', '#E6C7C0', '#DCDCD2', '#C9D8C2'];
  const night = zone.palette.night > 0.4;
  return base.map((c, i) => {
    let col = mixHex(c, i % 2 ? zone.palette.skyTop : zone.palette.accent, 0.14);
    if (night) col = mixHex(col, '#3B3F73', 0.55);
    return col;
  });
}

/** True when a prop at (s, side) would crowd a gem or a flower bed. */
function nearBeat(s: number, side: number, radius: number): boolean {
  return LANDMARK_CLEARINGS.some((c) => c.side === side && Math.abs(c.s - s) < radius + c.radius - 1.2);
}

const SMALL_PROPS: [string, number][] = [
  ['cone', 3],
  ['bollard', 3],
  ['bin', 2],
  ['planter', 3],
  ['junction', 1.5],
  ['crates', 1.5],
  ['scooter', 2.5],
  ['bicycle', 1.5],
  ['vending', 1.2],
  ['bench', 1.5],
  ['mirror_pole', 1.2],
  ['sign_round', 1],
  ['auto', 1.2],
  ['bush', 2],
];

function pickWeighted<T extends string>(list: [T, number][], r: number): T {
  const total = list.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [k, w] of list) {
    x -= w;
    if (x <= 0) return k;
  }
  return list[0][0];
}

export function buildLayout(): { placements: Placement[]; poles: PolePoint[] } {
  const placements: Placement[] = [];
  const poles: PolePoint[] = [];

  for (const zone of ZONES) {
    const rand = rng(1000 + zone.index * 7919);
    const pal = wallPalette(zone);
    const start = zone.startS;
    const end = zone.startS + zone.lengthS;
    const tint = () => ({
      wall: pal[Math.floor(rand() * pal.length)],
      wall2: pal[Math.floor(rand() * pal.length)],
      accent: rand() < 0.55 ? zone.palette.accent : pal[Math.floor(rand() * pal.length)],
    });
    const push = (p: Omit<Placement, 'zone' | 'tint'> & { tint?: Placement['tint'] }) =>
      placements.push({ ...p, zone: zone.index, tint: p.tint ?? tint() });

    for (const side of [-1, 1] as const) {
      const faceRoad = side > 0 ? Math.PI / 2 : -Math.PI / 2;

      // Row 1: house fronts close to the road (dense like a real lane)
      let cursor = start + rand() * 1.2;
      while (cursor < end) {
        const names = Object.keys(HOUSES);
        const prop = names[Math.floor(rand() * names.length)];
        const w = HOUSES[prop];
        const center = cursor + w / 2;
        if (center > end) break;
        push({ prop, s: center, lateral: side * (6.4 + rand() * 0.8), yaw: faceRoad, scale: 0.95 + rand() * 0.15 });
        cursor += w + 0.5 + rand() * 1.4;
        // something in the gap between houses
        const gapS = cursor - 0.6;
        const g = rand();
        if (g < 0.45) push({ prop: rand() < 0.6 ? 'tree_round' : 'tree_tall', s: gapS, lateral: side * (7.6 + rand() * 1.5), yaw: rand() * 6.28, scale: 0.8 + rand() * 0.35 });
        else if (g < 0.7) push({ prop: 'bush', s: gapS, lateral: side * (6.2 + rand()), yaw: rand() * 6.28, scale: 1 });
      }

      // Compound walls in front of some houses (keeps the lane feeling enclosed)
      let wc = start + 2 + rand() * 3;
      while (wc < end - 2) {
        if (!nearBeat(wc, side, 3.2) && rand() < 0.5) {
          push({ prop: 'wall_seg', s: wc, lateral: side * 4.35, yaw: faceRoad, scale: 1 });
        }
        wc += 4.2 + rand() * 4;
      }

      // Row 2: backdrop skyline
      cursor = start + rand() * 2;
      while (cursor < end) {
        const names = ['house_b', 'house_d', 'house_a', 'house_d'];
        const prop = names[Math.floor(rand() * names.length)];
        const w = HOUSES[prop] * 1.2;
        push({ prop, s: cursor + w / 2, lateral: side * (14 + rand() * 3), yaw: faceRoad + (rand() - 0.5) * 0.3, scale: 1.1 + rand() * 0.35 });
        cursor += w + rand() * 2;
        if (rand() < 0.6) push({ prop: rand() < 0.5 ? 'tree_round' : 'tree_tall', s: cursor - 0.5, lateral: side * (12 + rand() * 2), yaw: rand() * 6.28, scale: 1.1 + rand() * 0.4 });
      }

      // Row 3: far planet filler, seen from orbit and over the horizon
      cursor = start;
      while (cursor < end) {
        const r = rand();
        const lat = side * (22 + rand() * 30);
        if (r < 0.45) push({ prop: rand() < 0.5 ? 'house_a' : 'house_c', s: cursor, lateral: lat, yaw: rand() * 6.28, scale: 1.2 + rand() * 0.5 });
        else push({ prop: rand() < 0.7 ? 'tree_round' : 'tree_tall', s: cursor, lateral: lat, yaw: rand() * 6.28, scale: 1.3 + rand() * 0.7 });
        cursor += 2.2 + rand() * 2.5;
      }

      // Sidewalk clutter: something every 1–2.5 m
      cursor = start + 0.6 + rand();
      while (cursor < end - 0.3) {
        if (!nearBeat(cursor, side, 1.4)) {
          const prop = pickWeighted(SMALL_PROPS, rand());
          let lateral = side * (2.55 + rand() * 0.45);
          let yaw = rand() * 6.28;
          if (prop === 'scooter' || prop === 'bicycle' || prop === 'auto') {
            lateral = side * (prop === 'auto' ? 2.75 : 2.85);
            yaw = (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.35;
          } else if (prop === 'vending' || prop === 'bench' || prop === 'junction') {
            lateral = side * 3.55;
            yaw = faceRoad;
          } else if (prop === 'mirror_pole' || prop === 'sign_round') {
            lateral = side * 2.75;
            yaw = Math.PI - side * 0.5;
          }
          push({ prop, s: cursor, lateral, yaw, scale: 1 });
        }
        cursor += 1.1 + rand() * 1.6;
      }

      // Power poles (wires are strung between them) and street lamps
      const phase = side > 0 ? 0 : 4.5;
      for (let ps = start + phase + 1; ps < end - 0.5; ps += 9) {
        push({ prop: 'power_pole', s: ps, lateral: side * 3.05, yaw: faceRoad, scale: 1 });
        poles.push({ s: ps, lateral: side * 3.05, side, zone: zone.index });
      }
    }

    // Zone 1 extras: banyan tree landmark and the chai stall
    if (zone.index === 0) {
      push({ prop: 'banyan', s: start + zone.lengthS * 0.55, lateral: -10.5, yaw: 0.4, scale: 1 });
      push({ prop: 'chai_cart', s: start + zone.lengthS * 0.42, lateral: 3.9, yaw: Math.PI / 2, scale: 1 });
    }
    if (zone.index === 1) {
      push({ prop: 'banyan', s: start + zone.lengthS * 0.3, lateral: 11, yaw: 1.2, scale: 1.1 });
    }
  }

  // keep s within the lap
  for (const p of placements) p.s = ((p.s % PLANET_CIRCUMFERENCE) + PLANET_CIRCUMFERENCE) % PLANET_CIRCUMFERENCE;
  return { placements, poles };
}
