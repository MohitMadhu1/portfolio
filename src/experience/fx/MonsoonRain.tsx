'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { InstancedMesh, Object3D } from 'three';
import { usePortfolioStore } from '@/experience/state/store';

const RAIN_COUNT = 120;

export function MonsoonRain() {
  const rainRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: RAIN_COUNT }, (_, i) => ({
        x: ((i * 37) % 18) - 9,
        y: (i * 19) % 12,
        z: ((i * 53) % 16) - 10,
      })),
    [],
  );

  useFrame((stateClock) => {
    if (!rainRef.current) return;
    const monsoon = Boolean(usePortfolioStore.getState().eggs.monsoon);
    rainRef.current.visible = monsoon;
    if (!monsoon) return;

    const t = stateClock.clock.elapsedTime;
    seeds.forEach((drop, idx) => {
      const y = 10 - ((drop.y + t * 14) % 11);
      dummy.position.set(drop.x, y, drop.z);
      dummy.scale.set(0.02, 0.45, 0.02);
      dummy.updateMatrix();
      rainRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    rainRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={rainRef} args={[undefined, undefined, RAIN_COUNT]} visible={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#9AD7FF" transparent opacity={0.75} />
    </instancedMesh>
  );
}
