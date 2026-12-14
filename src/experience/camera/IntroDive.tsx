'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { BlockTitle } from '@/experience/info/BlockTitle';
import { usePortfolioStore } from '@/experience/state/store';

/**
 * 3D block-letter title ("MOHIT / MADHU") hovering in orbit during title screen,
 * plus the 3.2 s dive rushing cloud cards.
 */
export function IntroDiveScene() {
  const titleGroupRef = useRef<Group>(null);
  const cloudsDiveRef = useRef<Group>(null);

  const cloudOffsets = useMemo(
    () => [
      [-6, 18, -14],
      [7, 28, -18],
      [-2, 42, -22],
    ],
    [],
  );

  useFrame((stateClock, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { introState, diveElapsed, stepDive, reducedMotion } = usePortfolioStore.getState();

    if (introState === 'diving') {
      stepDive(dt);
    }

    if (titleGroupRef.current) {
      const visible = introState === 'title';
      titleGroupRef.current.visible = visible;
      if (visible && !reducedMotion) {
        const t = stateClock.clock.elapsedTime;
        titleGroupRef.current.position.y = 4.5 + Math.sin(t * 1.4) * 0.45;
      }
    }

    if (cloudsDiveRef.current) {
      cloudsDiveRef.current.visible =
        introState === 'diving' && diveElapsed > 1.2 && diveElapsed < 2.6;
    }
  });

  return (
    <group>
      {/* Orbiting Title Block Letters in front of planet */}
      <group ref={titleGroupRef} position={[0, 4.5, 42]}>
        <BlockTitle
          s={0}
          lines={['MOHIT', 'MADHU']}
          accent="#F6A21A"
          placement="sky"
          height={4.2}
          cellSize={0.95}
        />
      </group>

      {/* Rushing cloud cards during the dive */}
      <group ref={cloudsDiveRef} visible={false}>
        {cloudOffsets.map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]}>
            <icosahedronGeometry args={[3.2, 1]} />
            <meshBasicMaterial color="#FFFFFF" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
