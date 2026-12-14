import { ALL_BEATS } from '@/experience/info/reveal';
import { speedStateFor, type SpeedState } from '@/experience/input/progressPhysics';

export type LocomotionClip =
  | 'idle_breathe'
  | 'idle_fidget'
  | 'sit_laptop_loop'
  | 'walk'
  | 'jog'
  | 'run'
  | 'run_cartoon'
  | 'jump_air'
  | 'wave'
  | 'point_right'
  | 'level_up_pose'
  | 'podium_bow';

export type LocomotionResult = {
  speedState: SpeedState;
  clip: LocomotionClip;
  upperClip: string | null;
  strideLength: number;
  isSitting: boolean;
  isZoomWheel: boolean;
};

const CLIP_BEATS = ALL_BEATS.filter((b) => Boolean(b.beat.characterClip));

export function resolveLocomotionState(params: {
  s: number;
  v: number;
  idleSeconds: number;
  inAir: boolean;
}): LocomotionResult {
  const absV = Math.abs(params.v);
  const speedState = speedStateFor(absV);

  if (params.inAir) {
    return {
      speedState,
      clip: 'jump_air',
      upperClip: null,
      strideLength: 0.7,
      isSitting: false,
      isZoomWheel: false,
    };
  }

  let clip: LocomotionClip = 'idle_breathe';
  let strideLength = 0.7;
  let isSitting = false;
  let isZoomWheel = false;

  if (speedState === 'idle') {
    if (params.idleSeconds >= 10) {
      clip = 'sit_laptop_loop';
      isSitting = true;
    } else if (params.idleSeconds >= 4) {
      clip = 'idle_fidget';
    }
  } else if (speedState === 'walk') {
    clip = 'walk';
    strideLength = 0.7;
  } else if (speedState === 'jog') {
    clip = 'jog';
    strideLength = 1.1;
  } else if (speedState === 'run') {
    clip = 'run';
    strideLength = 1.6;
  } else {
    clip = 'run_cartoon';
    strideLength = 1.6;
    isZoomWheel = true;
  }

  // Upper-body one-shot beats keyed to road position
  let upperClip: string | null = null;
  for (const b of CLIP_BEATS) {
    if (Math.abs(params.s - b.s) <= 1.2) {
      upperClip = b.beat.characterClip ?? null;
      break;
    }
  }

  return {
    speedState,
    clip,
    upperClip,
    strideLength,
    isSitting,
    isZoomWheel,
  };
}
