import { PLANET_CIRCUMFERENCE } from '@/content/zones';
import { LANDMARKS, findNearestReadStop } from '@/experience/info/reveal';

export type SpeedState = 'idle' | 'walk' | 'jog' | 'run' | 'zoom';

export const SPRING_OMEGA = 6; // rad/s, critically damped (Section 6.3)
export const READ_DETENT_RADIUS = 1.2; // m
export const READ_DETENT_MULTIPLIER = 0.4;
export const SNAP_IDLE_MS = 450;
// only settle onto a gem you are already standing at, so walking on is never pulled back
export const SNAP_MAX_RADIUS = 1.2;

export function clampS(s: number): number {
  return Math.max(0, Math.min(PLANET_CIRCUMFERENCE, s));
}

/**
 * Gap glide: away from the stops the walk covers ground up to GAP_STRIDE times faster, so the
 * empty street between two letters takes a few flicks instead of a long scroll. Within
 * STRIDE_NEAR metres of a stop it is back to a normal walk, so you never fly past one.
 */
const STOP_S = LANDMARKS.map((l) => l.s).sort((a, b) => a - b);
export const GAP_STRIDE = 2.6;
const STRIDE_NEAR = 2.5;
const STRIDE_FAR = 7;

export function strideAtS(s: number): number {
  let d = Infinity;
  for (const x of STOP_S) d = Math.min(d, Math.abs(x - s));
  const k = Math.max(0, Math.min(1, (d - STRIDE_NEAR) / (STRIDE_FAR - STRIDE_NEAR)));
  return 1 + (GAP_STRIDE - 1) * k * k * (3 - 2 * k);
}

export function detentAtS(s: number, opened: readonly string[] = []): number {
  const nearest = findNearestReadStop(s, READ_DETENT_RADIUS, opened);
  return (nearest ? READ_DETENT_MULTIPLIER : 1.0) * strideAtS(s);
}

/** One wheel notch (deltaY 100) moves the walk about 0.95 m: close to a short tap of the arrow key. */
export const WHEEL_FACTOR = 0.0115;
/**
 * The speed cap: scrolling may only put the walk target this far ahead of the walker, so even
 * a frantic spin tops out at a brisk walk (about MAX_LEAD * omega / 2 = 4.2 m/s; keys walk 2.2).
 */
export const MAX_LEAD = 1.4;

/** `delta` trimmed so the target stays within MAX_LEAD (times the street's stride) of the walker. */
export function capLead(s: number, sTarget: number, delta: number): number {
  const lim = MAX_LEAD * strideAtS(s);
  const ahead = sTarget + delta - s;
  if (ahead > lim) return Math.max(0, s + lim - sTarget);
  if (ahead < -lim) return Math.min(0, s - lim - sTarget);
  return delta;
}

export function wheelDeltaToSDelta(
  deltaX: number,
  deltaY: number,
  deltaMode: number,
  currentTargetS: number,
  opened: readonly string[] = [],
): number {
  let raw = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
  if (deltaMode === 1) raw *= 16;
  else if (deltaMode === 2) raw *= 400;
  const clamped = Math.max(-120, Math.min(120, raw));
  return clamped * WHEEL_FACTOR * detentAtS(currentTargetS, opened);
}

export function touchDeltaToSDelta(
  dx: number,
  dy: number,
  currentTargetS: number,
  opened: readonly string[] = [],
): number {
  const primary = Math.abs(dy) >= Math.abs(dx) ? -dy : -dx;
  return primary * 0.034 * detentAtS(currentTargetS, opened);
}

export function decayTouchVelocity(velocity: number, dt: number): number {
  return velocity * Math.pow(0.92, dt * 60);
}

/**
 * Analytical critically damped spring step (omega = 6 rad/s, zero overshoot).
 */
export function stepCriticallyDampedSpring(
  current: number,
  target: number,
  velocity: number,
  dt: number,
  omega = SPRING_OMEGA,
): { value: number; velocity: number } {
  if (dt <= 0) return { value: current, velocity };
  const diff = current - target;
  const exp = Math.exp(-omega * dt);
  const value = target + (diff + (velocity + omega * diff) * dt) * exp;
  const nextVel = (velocity - omega * (velocity + omega * diff) * dt) * exp;
  return { value: clampS(value), velocity: nextVel };
}

export function speedStateFor(absV: number): SpeedState {
  if (absV < 0.15) return 'idle';
  if (absV < 2.2) return 'walk';
  if (absV < 4.5) return 'jog';
  if (absV < 8.0) return 'run';
  return 'zoom';
}
