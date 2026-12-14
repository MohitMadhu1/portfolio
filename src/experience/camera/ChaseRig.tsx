'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Vector3 } from 'three';
import { PLANET_CIRCUMFERENCE } from '@/content/zones';
import { speedStateFor } from '@/experience/input/progressPhysics';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';
import { computeDirectorOffset } from './Director';

export function ChaseRig() {
  const pointerRef = useRef({ x: 0, y: 0 });
  const posSpringRef = useRef(new Vector3(0, 2.3, 4.6));
  const targetSpringRef = useRef(new Vector3(0, 1.0, -7.0));
  const desiredPos = useMemo(() => new Vector3(), []);
  const desiredTarget = useMemo(() => new Vector3(), []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  useFrame((stateClock, rawDelta) => {
    const { camera, size } = stateClock;
    const dt = Math.min(0.05, rawDelta);
    const { s, v, reducedMotion, fastTravel, introState, diveElapsed } =
      usePortfolioStore.getState();

    // Title / Loading Orbit camera (~140 m from planet center at [0, -48, 0])
    if (introState === 'loading' || introState === 'title') {
      const orbitAngle = reducedMotion ? 0 : stateClock.clock.elapsedTime * 0.05;
      const dist = 140;
      camera.position.set(Math.sin(orbitAngle) * dist, 10, Math.cos(orbitAngle) * dist - 48);
      camera.lookAt(0, -48, 0);
      return;
    }

    // 3.2 s Intro Dive spline from orbit (140 m) into chase rig
    if (introState === 'diving') {
      const t = Math.max(0, Math.min(1, diveElapsed / 2.6));
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      desiredPos.set(0, 10 * (1 - eased) + 2.3 * eased, 92 * (1 - eased) + 4.6 * eased);
      desiredTarget.set(0, -48 * (1 - eased) + 1.0 * eased, -7.0 * eased);
      posSpringRef.current.copy(desiredPos);
      targetSpringRef.current.copy(desiredTarget);
      camera.position.copy(desiredPos);
      camera.lookAt(desiredTarget);
      return;
    }
    const roadOffset = roadOffsetAtS(s);

    const aspect = size.width / Math.max(1, size.height);
    const baseFov = aspect < 0.9 ? 66 : 58;
    const speedState = speedStateFor(Math.abs(v));
    const speedFovBoost = reducedMotion
      ? 0
      : speedState === 'zoom'
        ? 9
        : speedState === 'run'
          ? 5
          : speedState === 'jog'
            ? 2
            : 0;

    const parallaxX = reducedMotion ? 0 : pointerRef.current.x;

    const outroSpan = 2.0;
    const outroT = Math.max(0, Math.min(1, (s - (PLANET_CIRCUMFERENCE - outroSpan)) / outroSpan));
    const outroSmooth = outroT * outroT * (3 - 2 * outroT);

    // Fast-travel arc: pull camera up to 25 m altitude over 1.6 s
    let ftAltitude = 0;
    let ftBack = 0;
    if (fastTravel?.active) {
      const p = fastTravel.elapsed / fastTravel.duration;
      const arc = Math.sin(p * Math.PI);
      ftAltitude = arc * 25;
      ftBack = arc * 16;
    }

    const dir = fastTravel?.active
      ? {
          posOffset: [0, 0, 0] as [number, number, number],
          targetOffset: [0, 0, 0] as [number, number, number],
        }
      : computeDirectorOffset(s, reducedMotion);

    desiredPos.set(
      roadOffset.lateral + parallaxX * 0.6 * (1 - outroSmooth) + dir.posOffset[0],
      roadOffset.elevation + 2.3 + ftAltitude + dir.posOffset[1] + outroSmooth * 24,
      4.6 + ftBack + dir.posOffset[2] + outroSmooth * 72,
    );
    desiredTarget.set(
      roadOffset.lateral + parallaxX * 0.4 * (1 - outroSmooth) + dir.targetOffset[0],
      roadOffset.elevation + 1.0 - ftAltitude * 0.1 + dir.targetOffset[1] - outroSmooth * 32,
      -7.0 + dir.targetOffset[2] + outroSmooth * 7.0,
    );

    const lagAlpha = 1 - Math.exp(-8 * dt);
    posSpringRef.current.lerp(desiredPos, lagAlpha);
    targetSpringRef.current.lerp(desiredTarget, lagAlpha);

    camera.position.copy(posSpringRef.current);
    camera.lookAt(targetSpringRef.current);
    if (!reducedMotion && !fastTravel?.active) {
      camera.rotation.z += roadOffset.rollRad * 0.6;
    }

    if (camera instanceof PerspectiveCamera) {
      const targetFov = baseFov + speedFovBoost;
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}
