'use client';

import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ZONES } from '@/content/zones';
import { LANDMARKS, findNearestReadStop, nearestLandmark, nextReadStopS, prevReadStopS } from '@/experience/info/reveal';
import {
  capLead,
  decayTouchVelocity,
  detentAtS,
  stepCriticallyDampedSpring,
  touchDeltaToSDelta,
  wheelDeltaToSDelta,
} from '@/experience/input/progressPhysics';
import { freshWheel, letterWheel, markLetterOpened, turnLetterPage } from '@/experience/info/letter';
import { usePortfolioStore } from '@/experience/state/store';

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

export function useProgressInput(containerRef: React.RefObject<HTMLDivElement | null>) {
  const springVelRef = useRef(0);
  const smoothedVRef = useRef(0);
  const keysRef = useRef({
    forward: false,
    backward: false,
    shift: false,
  });
  const keyHoldSecRef = useRef(0);
  const backHoldSecRef = useRef(0);
  const clickTimestampsRef = useRef<number[]>([]);
  const konamiIdxRef = useRef(0);
  const lastInputMsRef = useRef(0);
  const swipeRef = useRef(0);
  const swipeUsedRef = useRef(false);
  const snappedSinceInputRef = useRef(true);
  const touchRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    moved: number;
    velS: number;
    lastTime: number;
  }>({
    active: false,
    x: 0,
    y: 0,
    moved: 0,
    velS: 0,
    lastTime: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const noteInput = () => {
      lastInputMsRef.current = performance.now();
      snappedSinceInputRef.current = false;
      usePortfolioStore.getState().markInteracted();
    };

    let lastAdvanceMs = 0;
    const turnPage = (dir: 1 | -1) => {
      if (turnLetterPage(dir)) noteInput();
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const state = usePortfolioStore.getState();
      if (state.introState !== 'walking' && state.introState !== 'outro') return;
      if (state.fastTravel?.active) return;
      if (state.cutscene && state.cutscene.release === null) {
        // scrolling advances the narration (one step per gesture)
        const now = performance.now();
        if (Math.abs(e.deltaY) + Math.abs(e.deltaX) > 4 && now - lastAdvanceMs > 420 && state.cutscene.t > 0.6) {
          lastAdvanceMs = now;
          state.advanceCutscene();
        }
        return;
      }
      if (state.openBeatId) {
        letterWheel(e);
        noteInput();
        return;
      }
      freshWheel();
      const delta = wheelDeltaToSDelta(e.deltaX, e.deltaY, e.deltaMode, state.sTarget, state.foundBeats);
      state.nudgeSTarget(capAtStop(state.sTarget, capLead(state.s, state.sTarget, delta)));
      noteInput();
    };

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

      if (state.cutscene && state.cutscene.release === null) {
        if ([' ', 'Enter', 'ArrowDown', 'ArrowRight', 'PageDown', 'e', 'E'].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat && state.cutscene.t > 0.4) state.advanceCutscene();
        } else if (e.key === 'Escape') {
          state.endCutscene();
        }
        return;
      }

      if (state.introState !== 'walking' && state.introState !== 'outro') {
        if (e.key === 'Home') state.startFastTravel(0);
        else if (e.key === 'End') state.startFastTravel(ZONES[ZONES.length - 1].startS);
        return;
      }

      if (state.openBeatId) {
        if (['ArrowDown', 'ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) turnPage(1);
          return;
        }
        if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) turnPage(-1);
          return;
        }
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        keysRef.current.forward = true;
        keysRef.current.shift = e.shiftKey;
        noteInput();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        keysRef.current.backward = true;
        keysRef.current.shift = e.shiftKey;
        noteInput();
      } else if (e.key === 'Shift') {
        keysRef.current.shift = true;
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        state.setSTarget(nextReadStopS(state.sTarget));
        noteInput();
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        state.setSTarget(prevReadStopS(state.sTarget));
        noteInput();
      } else if (e.key === 'Home') {
        e.preventDefault();
        state.startFastTravel(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        state.startFastTravel(ZONES[ZONES.length - 1].startS);
      } else if (e.key === ' ') {
        e.preventDefault();
        state.triggerJump();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        keysRef.current.forward = false;
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        keysRef.current.backward = false;
      } else if (e.key === 'Shift') {
        keysRef.current.shift = false;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest('[data-hud]')) return;
      touchRef.current = {
        active: true,
        x: e.clientX,
        y: e.clientY,
        moved: 0,
        velS: 0,
        lastTime: performance.now(),
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!touchRef.current.active) return;
      const dx = e.clientX - touchRef.current.x;
      const dy = e.clientY - touchRef.current.y;
      touchRef.current.x = e.clientX;
      touchRef.current.y = e.clientY;
      touchRef.current.moved += Math.abs(dx) + Math.abs(dy);

      // Touch drags move the road; mouse click/drag just tracks click-to-jump
      if (e.pointerType !== 'mouse' && touchRef.current.moved > 4) {
        const now = performance.now();
        const dt = Math.max(0.008, (now - touchRef.current.lastTime) / 1000);
        touchRef.current.lastTime = now;
        const state = usePortfolioStore.getState();
        if (state.cutscene && state.cutscene.release === null) return;
        if (state.openBeatId) {
          // a swipe turns one page: up for the next, down for the previous
          swipeRef.current += dy;
          if (!swipeRef.current || Math.abs(swipeRef.current) < 36 || swipeUsedRef.current) return;
          swipeUsedRef.current = true;
          turnPage(swipeRef.current < 0 ? 1 : -1);
          return;
        }
        const raw = touchDeltaToSDelta(dx, dy, state.sTarget, state.foundBeats);
        const delta = capAtStop(state.sTarget, capLead(state.s, state.sTarget, raw));
        state.nudgeSTarget(delta);
        touchRef.current.velS = delta / dt;
        noteInput();
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!touchRef.current.active) return;
      const wasTap = touchRef.current.moved < 8;
      touchRef.current.active = false;
      swipeRef.current = 0;
      swipeUsedRef.current = false;
      const state = usePortfolioStore.getState();
      if (state.introState !== 'walking') return;
      if (state.cutscene && state.cutscene.release === null) {
        // a tap / click advances the narration
        if (wasTap) state.advanceCutscene();
        return;
      }
      if (state.openBeatId) {
        // a tap on the street turns the page too
        if (wasTap && !(e.target as HTMLElement | null)?.closest('[data-hud]')) turnPage(1);
        return;
      }
      if (wasTap && !(e.target as HTMLElement | null)?.closest('[data-hud]')) {
        const now = performance.now();
        clickTimestampsRef.current = clickTimestampsRef.current.filter((t) => now - t < 2000);
        clickTimestampsRef.current.push(now);
        if (clickTimestampsRef.current.length >= 5) {
          clickTimestampsRef.current = [];
          state.triggerBackflip();
        } else {
          state.triggerJump();
        }
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [containerRef]);

  // Step input, momentum, snap-to-read, and critically damped spring per frame
  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const state = usePortfolioStore.getState();

    if (state.fastTravel?.active) {
      springVelRef.current = 0;
      smoothedVRef.current = 0;
      state.stepFastTravel(dt);
      return;
    }

    // Arriving at a stop opens its letter and holds you there
    const inCutscene = !!state.cutscene && state.cutscene.release === null;
    // the stop just left counts again once the walk has passed through to its other side
    const left = state.leftStop;
    if (left && (state.sTarget - left.s) * left.dir < -left.reach - 0.2) state.setLeftStop(null);
    if (!state.openBeatId && state.introState === 'walking' && !inCutscene) {
      // judged by where you are heading: the walker may still be catching up
      const stop = nearestLandmark(state.sTarget);
      // only when heading into it: stepping back out of a letter must not reopen it
      if (stop && stop.id !== state.leftStop?.id && Math.abs(stop.s - state.sTarget) <= stop.reach) {
        // met from ahead (walking back) it opens at its last page and plays in reverse
        state.openBeat(stop.id, state.s > stop.s + 0.05);
        markLetterOpened();
        state.setSTarget(stop.s);
        keysRef.current.forward = false;
        keysRef.current.backward = false;
        touchRef.current.velS = 0;
      }
    }

    const { forward, backward, shift } = keysRef.current;
    const dir = inCutscene || state.openBeatId ? 0 : (forward ? 1 : 0) - (backward ? 1 : 0);
    if (dir < 0) {
      backHoldSecRef.current += dt;
      if (backHoldSecRef.current >= 3.0 && !state.eggs.moonwalk) {
        state.setEgg('moonwalk', true);
      }
    } else {
      backHoldSecRef.current = 0;
      if (state.eggs.moonwalk) state.setEgg('moonwalk', false);
    }

    if (dir !== 0) {
      keyHoldSecRef.current = Math.min(0.25, keyHoldSecRef.current + dt);
      const accel = keyHoldSecRef.current / 0.25;
      const maxSpeed = shift ? 6.0 : 2.6;
      const step = dir * maxSpeed * accel * dt * detentAtS(state.sTarget, state.foundBeats);
      state.nudgeSTarget(capAtStop(state.sTarget, step));
      lastInputMsRef.current = performance.now();
      snappedSinceInputRef.current = false;
    } else {
      keyHoldSecRef.current = 0;
    }

    // Touch momentum when released
    if (!touchRef.current.active && Math.abs(touchRef.current.velS) > 0.05) {
      state.nudgeSTarget(capAtStop(state.sTarget, capLead(state.s, state.sTarget, touchRef.current.velS * dt)));
      touchRef.current.velS = decayTouchVelocity(touchRef.current.velS, dt);
      lastInputMsRef.current = performance.now();
      snappedSinceInputRef.current = false;
    } else if (!touchRef.current.active) {
      touchRef.current.velS = 0;
    }

    // (no idle snapping: a stop opens its letter by itself, and pulling you onto one would reopen it)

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
