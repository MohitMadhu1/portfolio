'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshToonMaterial } from 'three';
import { ZONES, zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { createOutlineHullMaterial } from './OutlineHull';

type CloudSpec = {
  id: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  puffs: { offset: [number, number, number]; radius: number }[];
};

const CLOUD_SPECS: CloudSpec[] = [
  {
    id: 0,
    x: -18,
    y: 12,
    z: -38,
    speed: 0.2,
    puffs: [
      { offset: [-0.9, 0, 0], radius: 0.9 },
      { offset: [0, 0.25, 0], radius: 1.25 },
      { offset: [1.0, 0, 0], radius: 0.85 },
    ],
  },
  {
    id: 1,
    x: 10,
    y: 14,
    z: -48,
    speed: 0.35,
    puffs: [
      { offset: [-0.7, 0, 0], radius: 0.8 },
      { offset: [0.2, 0.2, 0], radius: 1.1 },
      { offset: [1.1, -0.1, 0], radius: 0.75 },
    ],
  },
  {
    id: 2,
    x: -6,
    y: 10,
    z: -28,
    speed: 0.5,
    puffs: [
      { offset: [-0.6, 0, 0], radius: 0.7 },
      { offset: [0.15, 0.15, 0], radius: 0.95 },
      { offset: [0.9, 0, 0], radius: 0.65 },
    ],
  },
  {
    id: 3,
    x: 22,
    y: 13,
    z: -44,
    speed: 0.2,
    puffs: [
      { offset: [-0.8, 0, 0], radius: 0.95 },
      { offset: [0.2, 0.2, 0], radius: 1.2 },
      { offset: [1.1, 0.05, 0], radius: 0.8 },
    ],
  },
  {
    id: 4,
    x: -24,
    y: 15,
    z: -52,
    speed: 0.35,
    puffs: [
      { offset: [-0.7, 0, 0], radius: 0.85 },
      { offset: [0.1, 0.2, 0], radius: 1.15 },
      { offset: [0.95, 0, 0], radius: 0.75 },
    ],
  },
  {
    id: 5,
    x: 4,
    y: 11,
    z: -32,
    speed: 0.5,
    puffs: [
      { offset: [-0.5, 0, 0], radius: 0.7 },
      { offset: [0.2, 0.15, 0], radius: 0.9 },
      { offset: [0.85, 0, 0], radius: 0.65 },
    ],
  },
];

export function Clouds() {
  const cloudRefs = useRef<(Group | null)[]>([]);
  const cloudMat = useMemo(() => new MeshToonMaterial({ color: '#FFFFFF' }), []);
  const outlineMat = useMemo(() => createOutlineHullMaterial({ widthPx: 2.2 }), []);
  const dayCol = useMemo(() => new Color('#FFFFFF'), []);
  const nightCol = useMemo(() => new Color('#5A4F9E'), []);

  useEffect(() => {
    return () => {
      cloudMat.dispose();
      outlineMat.dispose();
    };
  }, [cloudMat, outlineMat]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, reducedMotion } = usePortfolioStore.getState();
    const { zone, u } = zoneAtS(s);
    const nextZone = ZONES[(zone.index + 1) % ZONES.length];
    const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
    const t = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
    const night = zone.palette.night + (nextZone.palette.night - zone.palette.night) * t;
    cloudMat.color.copy(dayCol).lerp(nightCol, night);

    if (reducedMotion) return;
    CLOUD_SPECS.forEach((spec, idx) => {
      const g = cloudRefs.current[idx];
      if (!g) return;
      g.position.x += spec.speed * dt;
      if (g.position.x > 34) g.position.x = -34;
    });
  });

  return (
    <group>
      {CLOUD_SPECS.map((spec, idx) => (
        <group
          key={spec.id}
          ref={(el) => {
            cloudRefs.current[idx] = el;
          }}
          position={[spec.x, spec.y, spec.z]}
        >
          {spec.puffs.map((puff, pIdx) => (
            <group key={pIdx} position={puff.offset}>
              <mesh material={cloudMat}>
                <icosahedronGeometry args={[puff.radius, 1]} />
              </mesh>
              <mesh material={outlineMat}>
                <icosahedronGeometry args={[puff.radius, 1]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
