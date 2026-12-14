'use client';

import { useMemo, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { phaseFor } from './reveal';

export function TimelinePost({
  s,
  lines,
  accent,
  side = 'R',
  lateral = 2.5,
}: {
  s: number;
  lines: string[];
  accent: string;
  side?: 'L' | 'R';
  lateral?: number;
}) {
  const groupRef = useRef<Group>(null);
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    const lat = (side === 'L' ? -1 : 1) * lateral + offset.lateral;
    const yaw = side === 'L' ? 0.42 : -0.42;
    return {
      pos: planetPositionAt(s, lat, offset.elevation),
      quat: planetQuaternionAt(s, lat, yaw),
    };
  }, [s, side, lateral]);

  const textStr = useMemo(() => lines.slice(0, 3).join('\n'), [lines]);

  useFrame(() => {
    if (!groupRef.current) return;
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);
    groupRef.current.visible = state.reveal > 0.01;
    groupRef.current.position.copy(pos);
    groupRef.current.scale.set(1, Math.max(0.01, state.reveal), 1);
  });

  return (
    <group ref={groupRef} position={pos} quaternion={quat}>
      {/* Concrete post (1.4 m) */}
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 1.4, 0.32]} />
        <meshToonMaterial color="#CBC6BA" />
      </mesh>
      {/* Accent painted top band */}
      <mesh position={[0, 1.32, 0]}>
        <boxGeometry args={[0.45, 0.24, 0.35]} />
        <meshToonMaterial color={accent} />
      </mesh>
      {/* Road-facing info plate */}
      <mesh position={[0, 0.85, 0.17]}>
        <boxGeometry args={[1.65, 0.68, 0.05]} />
        <meshBasicMaterial color="#17161C" />
      </mesh>
      <mesh position={[0, 0.85, 0.19]}>
        <boxGeometry args={[1.57, 0.6, 0.05]} />
        <meshBasicMaterial color="#F4F1E8" />
      </mesh>
      <Text
        position={[0, 0.85, 0.23]}
        fontSize={0.11}
        maxWidth={1.45}
        lineHeight={1.25}
        color="#17161C"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        sdfGlyphSize={64}
      >
        {textStr}
      </Text>
    </group>
  );
}
