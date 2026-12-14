'use client';

import { useMemo, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { phaseFor } from './reveal';

export function Sign({
  s,
  lines,
  accent,
  side = 'R',
  lateral = 4,
  height = 1.8,
  anim = 'rise',
  width = 3.2,
  plateColor = '#F4F1E8',
}: {
  s: number;
  lines: string[];
  accent: string;
  side?: 'L' | 'R' | 'over' | 'sky';
  lateral?: number;
  height?: number;
  anim?: 'rise' | 'flip' | 'unroll' | 'type' | 'custom';
  width?: number;
  plateColor?: string;
}) {
  const groupRef = useRef<Group>(null);
  const plateRef = useRef<Group>(null);
  const fullText = useMemo(() => lines.slice(0, 3).join('\n'), [lines]);

  const { pos, quat, baseYaw } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    const lat =
      side === 'over' || side === 'sky'
        ? offset.lateral
        : (side === 'L' ? -1 : 1) * lateral + offset.lateral;
    const yaw = side === 'L' ? 0.38 : side === 'R' ? -0.38 : 0;
    return {
      pos: planetPositionAt(s, lat, offset.elevation),
      quat: planetQuaternionAt(s, lat, yaw),
      baseYaw: yaw,
    };
  }, [s, side, lateral]);

  const plateHeight = Math.max(0.85, 0.48 + lines.slice(0, 3).length * 0.34);

  useFrame(() => {
    if (!groupRef.current || !plateRef.current) return;
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);
    const rev = state.reveal;
    groupRef.current.visible = rev > 0.01;

    if (anim === 'flip') {
      plateRef.current.rotation.y = (1 - rev) * Math.PI;
      groupRef.current.scale.setScalar(Math.max(0.01, rev));
    } else if (anim === 'unroll') {
      plateRef.current.scale.set(1, Math.max(0.05, rev), 1);
      groupRef.current.scale.setScalar(1);
    } else {
      // Springy rise
      const overshoot = rev > 0.7 ? 1 + Math.sin(((rev - 0.7) / 0.3) * Math.PI) * 0.06 : rev;
      groupRef.current.scale.setScalar(Math.max(0.01, overshoot));
    }

    // Subtle auto-yaw toward camera within 12 m (±25 deg clamped)
    if (state.distance < 12 && state.distance > -4 && side !== 'over' && side !== 'sky') {
      const toward = Math.max(-0.42, Math.min(0.42, -baseYaw * 0.45));
      plateRef.current.rotation.y += (toward - plateRef.current.rotation.y) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={pos} quaternion={quat}>
      {/* Post */}
      {side !== 'over' && side !== 'sky' ? (
        <mesh position={[0, height * 0.5, -0.05]} castShadow>
          <cylinderGeometry args={[0.055, 0.07, height, 8]} />
          <meshToonMaterial color="#4A4A55" />
        </mesh>
      ) : null}

      <group ref={plateRef} position={[0, height, 0]}>
        {/* Ink outline frame */}
        <mesh position={[0, 0, -0.03]}>
          <boxGeometry args={[width + 0.12, plateHeight + 0.12, 0.08]} />
          <meshBasicMaterial color="#17161C" />
        </mesh>
        {/* Plate face */}
        <mesh position={[0, 0, 0]} castShadow>
          <boxGeometry args={[width, plateHeight, 0.06]} />
          <meshToonMaterial color={plateColor} />
        </mesh>
        {/* Accent top stripe */}
        <mesh position={[0, plateHeight / 2 - 0.06, 0.035]}>
          <boxGeometry args={[width - 0.1, 0.07, 0.02]} />
          <meshBasicMaterial color={accent} />
        </mesh>
        <Text
          position={[0, -0.02, 0.05]}
          fontSize={0.21}
          maxWidth={width - 0.3}
          lineHeight={1.2}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          sdfGlyphSize={64}
        >
          {fullText}
        </Text>
      </group>
    </group>
  );
}
