'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function BeachProp({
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

export function Z12LighthousePoint() {
  const zone = ZONES[11];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const beamRef = useRef<Group>(null);
  const boatsRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    if (beamRef.current) {
      beamRef.current.rotation.y = t * 0.9 + u * 2.0;
    }

    if (boatsRef.current) {
      boatsRef.current.children.forEach((boat, idx) => {
        boat.position.y = 0.18 + Math.sin(t * 2.2 + idx * 1.3) * 0.1;
        boat.rotation.z = Math.sin(t * 1.8 + idx) * 0.08;
      });
    }
  });

  return (
    <group name="z12-lighthouse-point-kit">
      {/* 12 m Red & White Striped Lighthouse Landmark (R8, u = 0.25) */}
      <BeachProp s={sOf(0.25)} lateral={8.0}>
        {[0, 1, 2, 3, 4].map((seg) => (
          <mesh key={seg} position={[0, 1.0 + seg * 2.0, 0]} castShadow>
            <cylinderGeometry args={[1.3 - seg * 0.12, 1.45 - seg * 0.12, 2.0, 14]} />
            <meshToonMaterial color={seg % 2 === 0 ? '#E63946' : '#FFFFFF'} />
          </mesh>
        ))}
        {/* Lantern room + sweeping light beam */}
        <mesh position={[0, 10.6, 0]}>
          <cylinderGeometry args={[0.85, 0.85, 1.1, 12]} />
          <meshBasicMaterial color="#FFE066" />
        </mesh>
        <mesh position={[0, 11.6, 0]}>
          <coneGeometry args={[1.05, 1.1, 12]} />
          <meshToonMaterial color="#E63946" />
        </mesh>
        <group ref={beamRef} position={[0, 10.6, 0]}>
          <mesh position={[0, 0, -6.5]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[2.2, 13.0, 14, 1, true]} />
            <meshBasicMaterial color="#FFF3B0" transparent opacity={0.28} depthWrite={false} />
          </mesh>
        </group>
      </BeachProp>

      {/* Red Indian Post Box (R3.5, u = 0.30) */}
      <BeachProp s={sOf(0.3)} lateral={3.5}>
        <mesh position={[0, 0.65, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.32, 1.3, 12]} />
          <meshToonMaterial color="#E63946" />
        </mesh>
        <mesh position={[0, 1.35, 0]}>
          <sphereGeometry args={[0.33, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshToonMaterial color="#E63946" />
        </mesh>
      </BeachProp>

      {/* Sea Pool + Jetty + 3 Bobbing Sailboats (L6, u = 0.42) */}
      <BeachProp s={sOf(0.42)} lateral={-6.4}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[4.4, 4.4, 0.08, 24]} />
          <meshToonMaterial color="#1F8FE0" />
        </mesh>
        <mesh position={[1.4, 0.25, 0]} castShadow>
          <boxGeometry args={[3.2, 0.2, 1.2]} />
          <meshToonMaterial color="#9C6B3C" />
        </mesh>
        <group ref={boatsRef}>
          {[-1.5, 0, 1.5].map((bz, idx) => (
            <group key={bz} position={[-1.0, 0.18, bz]}>
              <mesh>
                <boxGeometry args={[1.1, 0.28, 0.55]} />
                <meshToonMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[0, 0.68, 0]}>
                <coneGeometry args={[0.38, 1.0, 4]} />
                <meshToonMaterial color={['#FF5A1F', '#2B6CFF', '#FFC61A'][idx]} />
              </mesh>
            </group>
          ))}
        </group>
      </BeachProp>

      {/* Sunset Bench at u = 0.88 */}
      <BeachProp s={sOf(0.88)} lateral={-2.4} yaw={0.4}>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[1.6, 0.16, 0.55]} />
          <meshToonMaterial color="#9C6B3C" />
        </mesh>
        <mesh position={[0, 0.75, 0.22]} castShadow>
          <boxGeometry args={[1.6, 0.5, 0.12]} />
          <meshToonMaterial color="#9C6B3C" />
        </mesh>
      </BeachProp>
    </group>
  );
}
