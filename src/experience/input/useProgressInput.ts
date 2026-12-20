'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ZONES } from '@/content/zones';
import { LANDMARKS, findNearestReadStop, nearestLandmark } from '@/experience/info/reveal';
import {
  capLead,
  stepCriticallyDampedSpring,
} from '@/experience/input/progressPhysics';
import { markLetterOpened } from '@/experience/info/letter';
import {
  WALK,
  HURRY,
  continueOn,
  goBack,
  isHurrying,
  stopHurry,
} from '@/experience/input/autoWalk';
import { usePortfolioStore } from '@/experience/state/store';

/** How close the walk comes to a stop before its letter opens (m). */
const ARRIVE = 0.06;
/** A skip brakes harder than the walk's own braking (WALK.brake), m/s^2. */
const HURRY_DECEL = 2.6;
/** Pace (m/s) the walk still has as it reaches a stop, and sets off with. */
const STOP_PACE = 0.3;

/**
 * The auto walk's pace at `s`: cruising in the gaps, braking smoothly into the next stop at a
 * constant deceleration and pulling away from the last one the same way (v^2 = v0^2 + 2ad), so
 * arriving looks like a person slowing to a halt, not a sudden drop in speed.
 */
function walkSpeed(s: number, hurrying: boolean, leftId: string | undefined): number {
  let next = Infinity;
  let prev = Infinity;
  for (const l of LANDMARKS) {
    if (l.s >= s - 0.001 && l.id !== leftId) next = Math.min(next, l.s - s);
    if (l.s <= s) prev = Math.min(prev, s - l.s);
  }
  const cruise = WALK.cruise * (hurrying ? HURRY : 1);
  const a = hurrying ? HURRY_DECEL : WALK.brake;
  const brake = Math.sqrt(STOP_PACE * STOP_PACE + 2 * a * Math.max(0, next));
  const launch = Math.sqrt(STOP_PACE * STOP_PACE + 2 * WALK.brake * Math.max(0, prev));
  return Math.min(cruise, brake, launch);
}

/**
 * Walking forward stops at the next letter not read yet: however hard you scroll, you glide
 * into it and it opens, instead of flying past.
 */
/**
 * Every stop is a wall the walk can't pass without opening its letter, in either direction:
 * walking on you meet it at page one, walking back you meet it at its last page.
 */
function capAtStop(from: number, delta: number): number {
  // the stop just left is no wall: turning around there carries on to the stop before it
  const left = usePortfolioStore.getState().leftStop?.id;
  if (delta > 0) {
    for (const l of LANDMARKS) {
      if (l.id === left) continue;
      // a stop you are standing at holds you too, until its letter has opened (a fast spin of
      // the wheel can send many events before the next frame opens it)
      if (l.s < from - 0.05) continue;
      if (l.s > from + delta) break;
      return Math.max(0, l.s - from);
    }
  } else if (delta < 0) {
    for (let i = LANDMARKS.length - 1; i >= 0; i--) {
      const l = LANDMARKS[i];
      if (l.id === left) continue;
      if (l.s > from + 0.05) continue;
      if (l.s < from + delta) break;
      return Math.min(0, l.s - from);
    }
  }
  return delta;
}

/**
 * The walk plays by itself (see autoWalk). The only controls: Space / Enter / → skip ahead,
 * ← / Backspace go back a page or a letter. Scrolling and swiping do nothing any more.
 */
export function useProgressInput(containerRef: React.RefObject<HTMLDivElement | null>) {
  const springVelRef = useRef(0);
  // the auto walk's current pace (m/s): it ramps toward walkSpeed, never jumps to it
  const paceRef = useRef(0);
  const smoothedVRef = useRef(0);
  const clickTimestampsRef = useRef<number[]>([]);
  const konamiIdxRef = useRef(0);
  const tapRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // the page itself never scrolls under the walk
    const onWheel = (e: WheelEvent) => e.preventDefault();

    const konamiSeq = [
      'ArrowUp',
      'ArrowUp',
      'ArrowDown',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ArrowLeft',
      'ArrowRight',
      'b',
      'a',
    ];

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const state = usePortfolioStore.getState();

      // Konami code detector (toggles monsoon mode)
      const expected = konamiSeq[konamiIdxRef.current];
      if (e.key === expected || e.key.toLowerCase() === expected) {
        konamiIdxRef.current += 1;
        if (konamiIdxRef.current >= konamiSeq.length) {
          konamiIdxRef.current = 0;
          state.toggleEgg('monsoon');
        }
      } else {
        konamiIdxRef.current = e.key === konamiSeq[0] ? 1 : 0;
      }

      if (state.introState === 'title') {
        // Space / Enter press the big Start button
        if ((e.key === ' ' || e.key === 'Enter') && !(target && target.closest('a, button'))) {
          e.preventDefault();
          document.querySelector<HTMLButtonElement>('.start-slab')?.click();
        }
        return;
      }
      if (state.cutscene && state.cutscene.release === null && e.key === 'Escape') {
        state.endCutscene();
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        state.startFastTravel(0);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        state.startFastTravel(ZONES[ZONES.length - 1].startS);
        return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        // a focused button or link keeps its own Enter / Space
        if (e.key !== 'ArrowRight' && target && target.closest('a, button')) return;
        e.preventDefault();
        if (!e.repeat) continueOn();
      } else if (e.key === 'ArrowLeft' || e.key === 'Backspace') {
        e.preventDefault();
        if (!e.repeat) goBack();
      }
    };

    // a tap or click on the street makes Mohit hop (five quick ones: a backflip)
    const onPointerDown = (e: PointerEvent) => {
      tapRef.current = (e.target as HTMLElement | null)?.closest('[data-hud]')
        ? null
        : { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const tap = tapRef.current;
      tapRef.current = null;
      if (!tap || Math.abs(e.clientX - tap.x) + Math.abs(e.clientY - tap.y) > 8) return;
      const state = usePortfolioStore.getState();
      if (state.introState !== 'walking' || state.openBeatId) return;
      if (state.cutscene && state.cutscene.release === null) return;
      const now = performance.now();
      clickTimestampsRef.current = clickTimestampsRef.current.filter((t) => now - t < 2000);
      clickTimestampsRef.current.push(now);
      if (clickTimestampsRef.current.length >= 5) {
        clickTimestampsRef.current = [];
        state.triggerBackflip();
      } else {
        state.triggerJump();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [containerRef]);

  // Walk on by itself, open letters on arrival, and ease the walker along a critically damped spring
  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = usePortfolioStore.getState();

    if (state.fastTravel?.active) {
      springVelRef.current = 0;
      smoothedVRef.current = 0;
      stopHurry();
      state.stepFastTravel(dt);
      return;
    }

    const inCutscene = !!state.cutscene && state.cutscene.release === null;
    // the stop just left counts again once the walk has passed through to its other side
    const left = state.leftStop;
    if (left && (state.sTarget - left.s) * left.dir < -left.reach - 0.2) state.setLeftStop(null);
    if (!state.openBeatId && state.introState === 'walking' && !inCutscene) {
      // judged by where you are heading: the walker may still be catching up
      const stop = nearestLandmark(state.sTarget);
      // the walk glides right up to the stop (see walkSpeed) and only then opens it, so it never
      // lurches the last metre
      if (stop && stop.id !== state.leftStop?.id && Math.abs(stop.s - state.sTarget) <= ARRIVE) {
        state.openBeat(stop.id);
        markLetterOpened();
        state.setSTarget(stop.s);
        stopHurry();
      }
    }

    // walking on by itself between the letters (a skip only makes it quicker)
    if (inCutscene) stopHurry();
    if (inCutscene || state.openBeatId) paceRef.current = 0;
    if (state.introState === 'walking' && !inCutscene && !state.openBeatId) {
      const want = walkSpeed(state.sTarget, isHurrying(), state.leftStop?.id);
      // speeding up is gradual (a skip too); slowing follows the braking curve, which is gentle
      const up = (isHurrying() ? 3 : 1.4) * dt;
      paceRef.current = Math.min(want, paceRef.current + up);
      const step = paceRef.current * dt;
      state.nudgeSTarget(capAtStop(state.sTarget, capLead(state.s, state.sTarget, step)));
    }

    const prevS = state.s;
    const { value: nextS, velocity: nextSpringVel } = stepCriticallyDampedSpring(
      state.s,
      state.sTarget,
      springVelRef.current,
      dt,
    );
    springVelRef.current = nextSpringVel;

    const rawV = dt > 0 ? (nextS - prevS) / dt : 0;
    const smoothAlpha = Math.min(1, dt / 0.1);
    smoothedVRef.current += (rawV - smoothedVRef.current) * smoothAlpha;

    state.setProgress(nextS, smoothedVRef.current);

    const activeStop = findNearestReadStop(nextS, 1.5);
    const stopLabel = activeStop?.stop.label ?? null;
    if (stopLabel !== state.activeReadStop) {
      state.setActiveReadStop(stopLabel);
    }
  });
}
