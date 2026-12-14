'use client';

import { useMemo, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { BlockTitle } from './BlockTitle';
import { phaseFor } from './reveal';

export function StatMonument({
  s,
  numberText,
  captionText,
  accent,
  side = 'R',
  lateral = 6,
  height = 0,
}: {
  s: number;
  numberText: string;
  captionText: string;
  accent: string;
  side?: 'L' | 'R' | 'over' | 'road';
  lateral?: number;
  height?: number;
}) {
  const plinthRef = useRef<Group>(null);
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    const lat =
      side === 'over' || side === 'road'
        ? offset.lateral
        : (side === 'L' ? -1 : 1) * lateral + offset.lateral;
    const yaw = side === 'L' ? 0.35 : side === 'R' ? -0.35 : 0;
    return {
      pos: planetPositionAt(s, lat, offset.elevation + height),
      quat: planetQuaternionAt(s, lat, yaw),
    };
  }, [s, side, lateral, height]);

  useFrame(() => {
    if (!plinthRef.current) return;
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);
    plinthRef.current.visible = state.reveal > 0.01;
    plinthRef.current.scale.setScalar(Math.max(0.01, state.reveal));
  });

  return (
    <group>
      <group ref={plinthRef} position={pos} quaternion={quat}>
        {/* Plinth base */}
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 0.7, 1.4]} />
          <meshToonMaterial color="#D9D4C7" />
        </mesh>
        {/* Plinth accent trim */}
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[2.9, 0.08, 1.5]} />
          <meshBasicMaterial color={accent} />
        </mesh>
        {/* Caption plate on front of plinth */}
        <mesh position={[0, 0.36, 0.72]}>
          <boxGeometry args={[2.3, 0.44, 0.04]} />
          <meshBasicMaterial color="#17161C" />
        </mesh>
        <mesh position={[0, 0.36, 0.74]}>
          <boxGeometry args={[2.22, 0.38, 0.04]} />
          <meshBasicMaterial color="#F4F1E8" />
        </mesh>
        <Text
          position={[0, 0.36, 0.78]}
          fontSize={0.14}
          maxWidth={2.05}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          sdfGlyphSize={64}
        >
          {captionText}
        </Text>
      </group>

      <BlockTitle
        s={s}
        lines={[numberText]}
        accent={accent}
        placement={side === 'L' ? 'L' : side === 'R' ? 'R' : 'over'}
        lateral={lateral}
        height={height + 1.85}
        cellSize={0.28}
      />
    </group>
  );
}
