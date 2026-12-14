'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function ClubProp({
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

export function Z10ClubStreet() {
  const zone = ZONES[9];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const xrCubeRef = useRef<Group>(null);
  const audienceRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    if (xrCubeRef.current) {
      xrCubeRef.current.rotation.set(t * 1.1, t * 1.5, 0);
    }

    // Audience stands & cheers at MATRIX stage big moment (u = 0.45)
    if (audienceRef.current) {
      const ovation = Math.abs(u - 0.45) < 0.1;
      audienceRef.current.children.forEach((fig, idx) => {
        fig.position.y = ovation ? 0.55 + Math.abs(Math.sin(t * 7 + idx)) * 0.25 : 0.35;
      });
    }
  });

  return (
    <group name="z10-club-street-kit">
      {/* String lights arch over Club Street */}
      {[0.08, 0.32, 0.62].map((uVal) => (
        <ClubProp key={uVal} s={sOf(uVal)} lateral={0}>
          <mesh position={[-2.6, 2.2, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 4.4, 6]} />
            <meshToonMaterial color="#3E3A6E" />
          </mesh>
          <mesh position={[2.6, 2.2, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 4.4, 6]} />
            <meshToonMaterial color="#3E3A6E" />
          </mesh>
          {[-1.8, -0.9, 0, 0.9, 1.8].map((bx, i) => (
            <mesh key={bx} position={[bx, 4.1, 0]}>
              <sphereGeometry args={[0.11, 8, 8]} />
              <meshBasicMaterial color={i % 2 === 0 ? '#FFB36B' : '#FF8A00'} />
            </mesh>
          ))}
        </ClubProp>
      ))}

      {/* 1. Training & Placement Cell Office (R5.8, u = 0.18) */}
      <ClubProp s={sOf(0.18)} lateral={5.8}>
        <mesh position={[0, 1.6, 0]} castShadow>
          <boxGeometry args={[3.4, 3.2, 4.0]} />
          <meshToonMaterial color="#D8CBB8" />
        </mesh>
        {/* Wall calendar */}
        <mesh position={[-1.76, 1.8, 0]}>
          <boxGeometry args={[0.08, 1.4, 1.8]} />
          <meshBasicMaterial color="#FFFDF8" />
        </mesh>
      </ClubProp>

      {/* 2. MATRIX Data Science Stage + Audience (L6.2, u = 0.45) */}
      <ClubProp s={sOf(0.45)} lateral={-6.2}>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[3.4, 0.8, 4.8]} />
          <meshToonMaterial color="#FF8A00" />
        </mesh>
        <mesh position={[-1.2, 2.2, 0]} castShadow>
          <boxGeometry args={[0.18, 2.4, 3.8]} />
          <meshBasicMaterial color="#FFFDF8" />
        </mesh>
        <group ref={audienceRef} position={[2.2, 0, 0]}>
          {[-1.5, -0.5, 0.5, 1.5].map((z) => (
            <mesh key={z} position={[0, 0.35, z]}>
              <capsuleGeometry args={[0.16, 0.4, 6, 8]} />
              <meshToonMaterial color="#3B4BA8" />
            </mesh>
          ))}
        </group>
      </ClubProp>

      {/* 3. GDG on Campus XR Stall + Spinning Cube Demo (R5.2, u = 0.76) */}
      <ClubProp s={sOf(0.76)} lateral={5.2}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[2.2, 1.1, 3.4]} />
          <meshToonMaterial color="#3B4BA8" />
        </mesh>
        <group ref={xrCubeRef} position={[-0.3, 1.8, 0]}>
          <mesh>
            <boxGeometry args={[0.68, 0.68, 0.68]} />
            <meshBasicMaterial color="#2EF2FF" wireframe />
          </mesh>
        </group>
      </ClubProp>
    </group>
  );
}
