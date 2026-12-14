'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function YardProp({
  s,
  lateral,
  yaw = 0,
  children,
}: {
  s: number;
  lateral: number;
  yaw?: number;
  children: React.ReactNode;
}) {
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    return {
      pos: planetPositionAt(s, lateral + offset.lateral, offset.elevation),
      quat: planetQuaternionAt(s, lateral + offset.lateral, yaw),
    };
  }, [s, lateral, yaw]);

  return (
    <group position={pos} quaternion={quat}>
      {children}
    </group>
  );
}

const PAGE_COLORS = [
  '#FF2E63',
  '#FFC61A',
  '#0F9BD8',
  '#3DDC97',
  '#7C5CFF',
  '#FF5A1F',
  '#2EF2FF',
  '#B28CFF',
  '#00B894',
  '#FF8A00',
];

export function Z04PageYard() {
  const zone = ZONES[3];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const panelRefs = useRef<(Group | null)[]>([]);
  const craneRef = useRef<Group>(null);
  const mixerRef = useRef<Group>(null);
  const enginesRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // 10 page panels slot in across u = 0.25..0.45, then domino-flip at u = 0.46!
    panelRefs.current.forEach((p, idx) => {
      if (!p) return;
      const slotT = Math.max(0, Math.min(1, (u - (0.22 + idx * 0.02)) / 0.06));
      p.scale.setScalar(Math.max(0.01, slotT));
      const flipT = Math.max(0, Math.min(1, (u - (0.44 + idx * 0.008)) / 0.04));
      p.rotation.y = flipT * Math.PI;
    });

    if (craneRef.current) {
      craneRef.current.rotation.y = Math.sin(t * 0.5) * 0.35;
    }
    if (mixerRef.current) {
      mixerRef.current.rotation.z = t * 1.8;
    }

    // 3 AI model engines roll into inference pipe across u = 0.45..0.58
    if (enginesRef.current) {
      const lockT = Math.max(0, Math.min(1, (u - 0.42) / 0.14));
      enginesRef.current.children.forEach((eng, idx) => {
        eng.position.x = -1.6 + lockT * 1.6;
        eng.position.y = 1.0 + Math.sin(t * 3 + idx) * 0.06;
      });
    }
  });

  return (
    <group name="z04-page-yard-kit">
      {/* 4-Storey Page Facade Scaffold + 10 domino-flipping UI panels (L6.5, u = 0.32) */}
      <YardProp s={sOf(0.32)} lateral={-6.5}>
        <mesh position={[0, 3.0, 0]} castShadow>
          <boxGeometry args={[0.35, 6.0, 6.8]} />
          <meshToonMaterial color="#FFC61A" />
        </mesh>
        {PAGE_COLORS.map((col, idx) => {
          const row = Math.floor(idx / 5);
          const colIdx = idx % 5;
          return (
            <group
              key={idx}
              ref={(el) => {
                panelRefs.current[idx] = el;
              }}
              position={[0.35, 1.5 + row * 2.2, -2.4 + colIdx * 1.2]}
            >
              {/* Front: wireframe blueprint */}
              <mesh position={[0.04, 0, 0]}>
                <boxGeometry args={[0.06, 1.5, 1.0]} />
                <meshToonMaterial color="#F4F1E8" />
              </mesh>
              {/* Back (revealed on flip): colorful finished UI */}
              <mesh position={[-0.04, 0, 0]}>
                <boxGeometry args={[0.06, 1.5, 1.0]} />
                <meshToonMaterial color={col} />
              </mesh>
            </group>
          );
        })}
      </YardProp>

      {/* Tower Crane (mid band, L13, u = 0.25) */}
      <YardProp s={sOf(0.25)} lateral={-13.0}>
        <mesh position={[0, 5.5, 0]} castShadow>
          <boxGeometry args={[0.7, 11.0, 0.7]} />
          <meshToonMaterial color="#FFC61A" />
        </mesh>
        <group ref={craneRef} position={[0, 11.0, 0]}>
          <mesh position={[2.2, 0, 0]} castShadow>
            <boxGeometry args={[7.0, 0.55, 0.55]} />
            <meshToonMaterial color="#FFC61A" />
          </mesh>
        </group>
      </YardProp>

      {/* 3 AI Model Engines Inference Pipeline (R6, u = 0.50) */}
      <YardProp s={sOf(0.5)} lateral={6.0}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[2.2, 1.0, 5.2]} />
          <meshToonMaterial color="#5A5F6B" />
        </mesh>
        <mesh position={[0.4, 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.35, 0.35, 5.0, 12]} />
          <meshToonMaterial color="#2EF2FF" />
        </mesh>
        <group ref={enginesRef}>
          {['#FF2E63', '#FFC61A', '#2EF2FF'].map((c, idx) => (
            <mesh key={c} position={[-1.2, 1.0, -1.6 + idx * 1.6]} castShadow>
              <boxGeometry args={[0.7, 0.7, 0.7]} />
              <meshToonMaterial color={c} />
            </mesh>
          ))}
        </group>
      </YardProp>

      {/* Rotating Cement Mixer + Safety Cones (u = 0.68) */}
      <YardProp s={sOf(0.68)} lateral={3.6}>
        <group ref={mixerRef} position={[0, 0.9, 0]}>
          <mesh rotation={[0.4, 0, 0]} castShadow>
            <cylinderGeometry args={[0.55, 0.65, 1.1, 10]} />
            <meshToonMaterial color="#FFC61A" />
          </mesh>
        </group>
      </YardProp>
      <YardProp s={sOf(0.18)} lateral={-2.1}>
        <mesh position={[0, 0.28, 0]}>
          <coneGeometry args={[0.2, 0.56, 8]} />
          <meshToonMaterial color="#FF5A1F" />
        </mesh>
      </YardProp>
    </group>
  );
}
