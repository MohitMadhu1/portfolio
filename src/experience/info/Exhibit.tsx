'use client';

import { useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { phaseFor } from './reveal';

export function Exhibit({
  s,
  lines,
  accent,
  side = 'R',
  lateral = 4,
  height = 1.4,
  link,
}: {
  s: number;
  lines: string[];
  accent: string;
  side?: 'L' | 'R' | 'over' | 'road';
  lateral?: number;
  height?: number;
  link?: string;
}) {
  const groupRef = useRef<Group>(null);
  const spinnerRef = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);
  const [pulse, setPulse] = useState(0);

  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    const lat =
      side === 'over' || side === 'road'
        ? offset.lateral
        : (side === 'L' ? -1 : 1) * lateral + offset.lateral;
    const yaw = side === 'L' ? 0.35 : side === 'R' ? -0.35 : 0;
    return {
      pos: planetPositionAt(s, lat, offset.elevation),
      quat: planetQuaternionAt(s, lat, yaw),
    };
  }, [s, side, lateral]);

  const title = lines[0] ?? 'Exhibit';
  const subtitle = lines.slice(1, 3).join(' · ');

  const handleTrigger = () => {
    setPulse(1);
    if (link) {
      window.open(link, '_blank', 'noopener,noreferrer');
    }
  };

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);

    if (groupRef.current) {
      groupRef.current.visible = state.reveal > 0.01;
      const bounce = pulse > 0 ? 1 + Math.sin(pulse * Math.PI) * 0.15 : 1;
      groupRef.current.scale.setScalar(Math.max(0.01, state.reveal * bounce));
    }

    if (pulse > 0) {
      setPulse((prev) => Math.max(0, prev - dt * 3));
    }

    if (spinnerRef.current && (state.phase === 'present' || state.phase === 'read')) {
      spinnerRef.current.rotation.y += dt * (hovered ? 2.8 : 1.1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={pos}
      quaternion={quat}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        handleTrigger();
      }}
    >
      {/* Interactive machine pedestal */}
      <mesh position={[0, height * 0.5, 0]} castShadow>
        <boxGeometry args={[1.6, height, 1.1]} />
        <meshToonMaterial color={hovered ? accent : '#D9D4C7'} />
      </mesh>

      {/* Spinning interactive module */}
      <group ref={spinnerRef} position={[0, height + 0.45, 0]}>
        <mesh castShadow>
          <octahedronGeometry args={[0.38, 0]} />
          <meshToonMaterial color={accent} />
        </mesh>
      </group>

      {/* Plate */}
      <mesh position={[0, height * 0.55, 0.58]}>
        <boxGeometry args={[2.1, 0.72, 0.04]} />
        <meshBasicMaterial color={hovered ? accent : '#17161C'} />
      </mesh>
      <mesh position={[0, height * 0.55, 0.6]}>
        <boxGeometry args={[2.0, 0.62, 0.04]} />
        <meshBasicMaterial color="#F4F1E8" />
      </mesh>
      <Text
        position={[0, height * 0.55, 0.63]}
        fontSize={0.13}
        maxWidth={1.85}
        lineHeight={1.2}
        color="#17161C"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        sdfGlyphSize={64}
      >
        {subtitle ? `${title}\n${subtitle}` : title}
      </Text>
    </group>
  );
}
