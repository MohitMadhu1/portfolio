'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

const PARTICLE_COUNT = 36;

type ParticleSeed = {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
};

function makeSeeds(): ParticleSeed[] {
  const out: ParticleSeed[] = [];
  let s = 99;
  const rnd = (a: number, b: number) => {
    s = (s * 16807) % 2147483647;
    return a + (b - a) * ((s - 1) / 2147483646);
  };
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    out.push({
      x: rnd(-7, 7),
      y: rnd(0.4, 4.5),
      z: rnd(-14, 2),
      phase: rnd(0, Math.PI * 2),
      speed: rnd(0.4, 1.2),
    });
  }
  return out;
}

export function Particles() {
  const meshRef = useRef<InstancedMesh>(null);
  const seeds = useMemo(() => makeSeeds(), []);
  const dummy = useMemo(() => new Object3D(), []);
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#FFE3B8' }), []);
  const colorTarget = useMemo(() => new Color(), []);

  useEffect(() => {
    return () => {
      mat.dispose();
    };
  }, [mat]);

  useFrame((stateClock) => {
    if (!meshRef.current) return;
    const { s, quality, reducedMotion } = usePortfolioStore.getState();
    const { zone } = zoneAtS(s);
    const activeCount = quality === 'high' ? PARTICLE_COUNT : quality === 'medium' ? 18 : 8;

    colorTarget.set(zone.palette.night > 0.3 ? '#2EF2FF' : zone.palette.accent);
    mat.color.copy(colorTarget);

    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      if (i >= activeCount) {
        dummy.scale.setScalar(0);
      } else {
        const seed = seeds[i];
        const driftY = Math.sin(t * seed.speed + seed.phase) * 0.35;
        const driftX = Math.cos(t * 0.6 + seed.phase) * 0.25;
        dummy.position.set(seed.x + driftX, seed.y + driftY, seed.z);
        dummy.rotation.set(t + seed.phase, t * 0.8, 0);
        dummy.scale.setScalar(0.055);
      }
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, mat, PARTICLE_COUNT]}>
      <octahedronGeometry args={[1, 0]} />
    </instancedMesh>
  );
}
