import { ALL_BEATS } from '@/experience/info/reveal';

export type LookAtTarget = {
  yawRad: number;
  pitchRad: number;
};

const MAX_YAW_RAD = (50 * Math.PI) / 180;
const MAX_PITCH_RAD = (20 * Math.PI) / 180;

/**
 * Finds the nearest active info object within 12 m and returns clamped head/spine angles
 * so Mohit visibly looks at what he walks past (Section 8.5).
 */
export function computeLookAtAngles(s: number, facingBackwards: boolean): LookAtTarget {
  let nearest: (typeof ALL_BEATS)[number] | null = null;
  let nearestAbs = Infinity;

  for (const b of ALL_BEATS) {
    if (b.beat.type === 'bubble' || b.beat.type === 'orbiters' || b.beat.type === 'moment') {
      continue;
    }
    const dist = b.s - s;
    const abs = Math.abs(dist);
    if (dist <= 12 && dist >= -3 && abs < nearestAbs) {
      nearestAbs = abs;
      nearest = b;
    }
  }

  if (!nearest) return { yawRad: 0, pitchRad: 0 };

  const side = nearest.beat.placement?.side ?? 'R';
  const lateral =
    side === 'L'
      ? -(nearest.beat.placement?.lateral ?? 4)
      : side === 'R'
        ? (nearest.beat.placement?.lateral ?? 4)
        : 0;
  const dz = Math.max(1.2, nearest.s - s + 1.5);
  const rawYaw = Math.atan2(-lateral, dz) * (facingBackwards ? -1 : 1);
  const height = nearest.beat.placement?.height ?? 1.8;
  const rawPitch = Math.atan2(height - 1.4, Math.hypot(lateral, dz));

  return {
    yawRad: Math.max(-MAX_YAW_RAD, Math.min(MAX_YAW_RAD, rawYaw)),
    pitchRad: Math.max(-MAX_PITCH_RAD, Math.min(MAX_PITCH_RAD, rawPitch)),
  };
}
