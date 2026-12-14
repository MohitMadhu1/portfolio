'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { PLANET_CIRCUMFERENCE, ZONES, arc } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

export type CharmDef = {
  id: string;
  unlockS: number;
  color: string;
  shape:
    | 'cup'
    | 'cap'
    | 'mic'
    | 'hat'
    | 'visor'
    | 'sword'
    | 'cube'
    | 'scroll'
    | 'trophy'
    | 'badge'
    | 'wrench'
    | 'shell';
};

const degToS = (deg: number) => (deg / 360) * PLANET_CIRCUMFERENCE;

export const CHARM_DEFS: CharmDef[] = [
  {
    id: 'chai-cup',
    unlockS: ZONES[0].startS + ZONES[0].lengthS * 0.92,
    color: '#C87D4B',
    shape: 'cup',
  },
  {
    id: 'grad-cap',
    unlockS: ZONES[1].startS + ZONES[1].lengthS * 0.88,
    color: '#17161C',
    shape: 'cap',
  },
  {
    id: 'on-air-mic',
    unlockS: ZONES[2].startS + ZONES[2].lengthS * 0.88,
    color: '#E10600',
    shape: 'mic',
  },
  {
    id: 'hard-hat',
    unlockS: ZONES[3].startS + ZONES[3].lengthS * 0.88,
    color: '#FFC61A',
    shape: 'hat',
  },
  {
    id: 'vr-goggles',
    unlockS: ZONES[4].startS + ZONES[4].lengthS * 0.88,
    color: '#2EF2FF',
    shape: 'visor',
  },
  { id: 'proj-7a', unlockS: degToS(arc(186)), color: '#0F9BD8', shape: 'cube' },
  { id: 'proj-7b', unlockS: degToS(arc(201)), color: '#7C5CFF', shape: 'cube' },
  { id: 'proj-7c', unlockS: degToS(arc(216)), color: '#B28CFF', shape: 'cube' },
  { id: 'proj-7d', unlockS: degToS(arc(231)), color: '#2F9E44', shape: 'cube' },
  {
    id: 'scroll',
    unlockS: ZONES[6].startS + ZONES[6].lengthS * 0.88,
    color: '#F4F1E8',
    shape: 'scroll',
  },
  {
    id: 'wrench',
    unlockS: ZONES[7].startS + ZONES[7].lengthS * 0.88,
    color: '#3DDC97',
    shape: 'wrench',
  },
  {
    id: 'trophy',
    unlockS: ZONES[8].startS + ZONES[8].lengthS * 0.85,
    color: '#FFD23F',
    shape: 'trophy',
  },
  {
    id: 'lanyard-badge',
    unlockS: ZONES[9].startS + ZONES[9].lengthS * 0.88,
    color: '#FF8A00',
    shape: 'badge',
  },
  {
    id: 'shell',
    unlockS: ZONES[10].startS + ZONES[10].lengthS * 0.82,
    color: '#FFC48A',
    shape: 'shell',
  },
];

export function Charms() {
  const charmRefs = useRef<(Group | null)[]>([]);
  const swingVelRef = useRef(0);
  const swingAngleRef = useRef(0);

  const slots = useMemo(
    () =>
      CHARM_DEFS.map((c, idx) => ({
        ...c,
        x: ((idx % 5) - 2) * 0.055,
        y: -Math.floor(idx / 5) * 0.065,
      })),
    [],
  );

  useFrame((stateClock, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, v, reducedMotion } = usePortfolioStore.getState();

    // Spring swing driven by walking speed
    const targetSwing = Math.max(-0.45, Math.min(0.45, -v * 0.05));
    const accel = (targetSwing - swingAngleRef.current) * 65 - swingVelRef.current * 8;
    swingVelRef.current += accel * dt;
    swingAngleRef.current += swingVelRef.current * dt;

    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;
    slots.forEach((slot, idx) => {
      const g = charmRefs.current[idx];
      if (!g) return;
      const unlocked = s >= slot.unlockS;
      g.visible = unlocked;
      if (unlocked) {
        g.rotation.z = swingAngleRef.current + Math.sin(t * 2.5 + idx) * 0.08;
        g.rotation.x = Math.abs(v) * 0.04;
      }
    });
  });

  return (
    <group position={[0, 0.88, 0.34]}>
      {slots.map((slot, idx) => (
        <group
          key={slot.id}
          ref={(el) => {
            charmRefs.current[idx] = el;
          }}
          position={[slot.x, slot.y, 0]}
          visible={false}
        >
          {slot.shape === 'cube' ? (
            <mesh>
              <boxGeometry args={[0.042, 0.042, 0.042]} />
              <meshToonMaterial color={slot.color} />
            </mesh>
          ) : slot.shape === 'sword' ? (
            <mesh rotation={[0, 0, 0.3]}>
              <boxGeometry args={[0.02, 0.08, 0.02]} />
              <meshToonMaterial color={slot.color} />
            </mesh>
          ) : (
            <mesh>
              <dodecahedronGeometry args={[0.025, 0]} />
              <meshToonMaterial color={slot.color} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}
