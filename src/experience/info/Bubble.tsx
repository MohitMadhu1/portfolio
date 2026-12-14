'use client';

import { useEffect, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { synthAudio } from '@/experience/audio/synth';
import { ALL_BEATS } from '@/experience/info/reveal';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';

const BUBBLE_BEATS = ALL_BEATS.filter((b) => b.beat.type === 'bubble');

export function Bubble() {
  const groupRef = useRef<Group>(null);
  const lastSRef = useRef(0);
  const typeCharsRef = useRef(0);
  const activeIdRef = useRef<string | null>(null);

  const s = usePortfolioStore((state) => state.s);
  const [displayedText, setDisplayedText] = useState('');

  // Determine which speech bubble is active in [u, u + 0.12]
  const activeBeat = BUBBLE_BEATS.find((b) => {
    const z = ZONES[b.zoneIndex];
    const windowMeters = Math.max(2.4, (z?.lengthS ?? 20) * 0.14);
    return s >= b.s && s <= b.s + windowMeters;
  });

  const fullText = activeBeat?.beat.text?.[0] ?? '';

  useEffect(() => {
    if (!activeBeat) {
      activeIdRef.current = null;
      typeCharsRef.current = 0;
      return;
    }
    if (activeIdRef.current !== activeBeat.id) {
      activeIdRef.current = activeBeat.id;
      const walkingBack = s < lastSRef.current;
      // Backward scroll shows full bubble immediately (Section 9.5)
      typeCharsRef.current = walkingBack ? fullText.length : 0;
    }
  }, [activeBeat, fullText.length, s]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const currentS = usePortfolioStore.getState().s;
    const walkingBack = currentS < lastSRef.current - 0.001;
    lastSRef.current = currentS;

    if (groupRef.current) {
      const offset = roadOffsetAtS(currentS);
      groupRef.current.position.set(offset.lateral + 0.48, offset.elevation + 2.02, 0);
      groupRef.current.visible = Boolean(activeBeat);
    }

    if (!activeBeat) {
      if (displayedText !== '') setDisplayedText('');
      return;
    }

    if (walkingBack) {
      typeCharsRef.current = fullText.length;
    } else if (typeCharsRef.current < fullText.length) {
      typeCharsRef.current = Math.min(fullText.length, typeCharsRef.current + dt * 40);
    }
    const nextSlice = fullText.slice(0, Math.floor(typeCharsRef.current));
    if (nextSlice !== displayedText) {
      setDisplayedText(nextSlice);
      if (!walkingBack && usePortfolioStore.getState().soundOn && nextSlice.length % 2 === 0) {
        synthAudio.playBlip();
      }
    }
  });

  if (!activeBeat) return null;

  return (
    <group ref={groupRef}>
      {/* Ink outline backing */}
      <mesh position={[0, 0, -0.02]}>
        <boxGeometry args={[2.56, 0.86, 0.04]} />
        <meshBasicMaterial color="#17161C" />
      </mesh>
      {/* Off-white bubble face */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[2.46, 0.76, 0.04]} />
        <meshBasicMaterial color="#FFFDF8" />
      </mesh>
      {/* Tail pointing down-left toward Mohit's mouth */}
      <mesh position={[-0.45, -0.44, 0]} rotation={[0, 0, 0.55]}>
        <coneGeometry args={[0.14, 0.26, 3]} />
        <meshBasicMaterial color="#17161C" />
      </mesh>
      <mesh position={[-0.44, -0.41, 0.015]} rotation={[0, 0, 0.55]}>
        <coneGeometry args={[0.1, 0.21, 3]} />
        <meshBasicMaterial color="#FFFDF8" />
      </mesh>
      <Text
        position={[0, 0, 0.04]}
        fontSize={0.145}
        maxWidth={2.2}
        lineHeight={1.2}
        color="#17161C"
        anchorX="center"
        anchorY="middle"
        textAlign="center"
        sdfGlyphSize={64}
      >
        {displayedText}
      </Text>
    </group>
  );
}
