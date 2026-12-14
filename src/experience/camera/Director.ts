import { ZONES } from '@/content/zones';
import { ALL_BEATS } from '@/experience/info/reveal';

export type DirectorOffset = {
  posOffset: [number, number, number];
  targetOffset: [number, number, number];
};

const CAMERA_BEATS = ALL_BEATS.filter((b) => Boolean(b.beat.camera));

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-4, b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes Section 7.2 Director shot offsets (swing, craneUp, lowHero) keyed strictly to s.
 * Automatically blends in/out over ~0.04 of zone length and returns zero when disabled.
 */
export function computeDirectorOffset(s: number, reducedMotion: boolean): DirectorOffset {
  if (reducedMotion) {
    return { posOffset: [0, 0, 0], targetOffset: [0, 0, 0] };
  }

  for (const beat of CAMERA_BEATS) {
    const zone = ZONES[beat.zoneIndex];
    const span = (zone?.lengthS ?? 24) * 0.08;
    const dist = Math.abs(s - beat.s);
    if (dist < span) {
      const weight = 1 - smoothstep(span * 0.35, span, dist);
      const side = beat.beat.placement?.side === 'L' ? -1 : 1;

      if (beat.beat.camera === 'craneUp') {
        return {
          posOffset: [0, 4.2 * weight, 2.2 * weight],
          targetOffset: [0, -0.5 * weight, -2.0 * weight],
        };
      }
      if (beat.beat.camera === 'lowHero') {
        return {
          posOffset: [-2.4 * weight, -1.4 * weight, -7.2 * weight],
          targetOffset: [0, 0.35 * weight, 7.0 * weight],
        };
      }
      if (beat.beat.camera === 'swing') {
        return {
          posOffset: [-1.4 * side * weight, 1.0 * weight, 0.4 * weight],
          targetOffset: [3.2 * side * weight, 1.4 * weight, 0],
        };
      }
    }
  }

  return { posOffset: [0, 0, 0], targetOffset: [0, 0, 0] };
}
