'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, InstancedMesh, Object3D } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function PlazaProp({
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

const CROWD_COUNT = 24;
const GCP_BADGE_COUNT = 19;

export function Z09TrophyPlaza() {
  const zone = ZONES[8];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const crowdRef = useRef<InstancedMesh>(null);
  const needleRef = useRef<Group>(null);
  const badgesRef = useRef<Group>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // Crowd stadium wave across stand
    if (crowdRef.current) {
      for (let i = 0; i < CROWD_COUNT; i += 1) {
        const row = Math.floor(i / 8);
        const col = i % 8;
        const wave = Math.max(0, Math.sin(t * 4 - col * 0.55)) * 0.35;
        dummy.position.set(row * 0.7, 0.8 + row * 0.65 + wave, (col - 3.5) * 0.85);
        dummy.scale.set(0.32, 0.65, 0.32);
        dummy.updateMatrix();
        crowdRef.current.setMatrixAt(i, dummy.matrix);
      }
      crowdRef.current.instanceMatrix.needsUpdate = true;
    }

    // LeetCode analog gauge needle sweeps 0 -> 1,650 keyed to u (0.28..0.42)
    if (needleRef.current) {
      const sweep = Math.max(0, Math.min(1, (u - 0.25) / 0.18));
      needleRef.current.rotation.z = 1.2 - sweep * 2.1;
    }

    // 19 Google Cloud badge medallions orbit balloon
    if (badgesRef.current) {
      badgesRef.current.rotation.y = t * 0.9;
    }
  });

  return (
    <group name="z09-trophy-plaza-kit">
      {/* Stadium Stand + Wave Crowd (L8.5, u = 0.25) */}
      <PlazaProp s={sOf(0.25)} lateral={-8.5}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[3.2, 2.6, 8.2]} />
          <meshToonMaterial color="#9D8CF5" />
        </mesh>
        <instancedMesh ref={crowdRef} args={[undefined, undefined, CROWD_COUNT]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshToonMaterial color="#FFD23F" />
        </instancedMesh>
      </PlazaProp>

      {/* 4-Step Podium + Big Trophy on 4th Step (R5.0, u = 0.18) */}
      <PlazaProp s={sOf(0.18)} lateral={5.0} yaw={-0.3}>
        {[
          { x: -1.2, h: 1.3, col: '#FFD23F' },
          { x: -0.4, h: 1.0, col: '#E4E7EE' },
          { x: 0.4, h: 0.75, col: '#C87D4B' },
          { x: 1.2, h: 0.55, col: '#C6FF3D' },
        ].map((step, i) => (
          <mesh key={i} position={[step.x, step.h / 2, 0]} castShadow>
            <boxGeometry args={[0.75, step.h, 1.0]} />
            <meshToonMaterial color={step.col} />
          </mesh>
        ))}
        {/* 4th place trophy */}
        <mesh position={[1.2, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.32, 0.14, 0.7, 10]} />
          <meshToonMaterial color="#FFD23F" />
        </mesh>
      </PlazaProp>

      {/* LeetCode 1,650 Analog Gauge (L6.0, u = 0.40) */}
      <PlazaProp s={sOf(0.4)} lateral={-6.0} yaw={0.35}>
        <mesh position={[0, 2.0, 0]} castShadow>
          <cylinderGeometry args={[1.6, 1.6, 0.35, 24]} />
          <meshToonMaterial color="#F4F1E8" />
        </mesh>
        <group ref={needleRef} position={[0, 2.0, 0.2]}>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[0.1, 1.1, 0.08]} />
            <meshBasicMaterial color="#E10600" />
          </mesh>
        </group>
      </PlazaProp>

      {/* Google Cloud Study Jams Balloon + 19 Orbiting Medallions (R7, u = 0.62) */}
      <PlazaProp s={sOf(0.62)} lateral={7.0}>
        <group position={[0, 4.8, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[1.4, 16, 12]} />
            <meshToonMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[-0.9, -0.3, 0]}>
            <sphereGeometry args={[0.9, 12, 10]} />
            <meshToonMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0.9, -0.3, 0]}>
            <sphereGeometry args={[0.9, 12, 10]} />
            <meshToonMaterial color="#FFFFFF" />
          </mesh>
          <group ref={badgesRef}>
            {Array.from({ length: GCP_BADGE_COUNT }, (_, idx) => {
              const a = (idx / GCP_BADGE_COUNT) * Math.PI * 2;
              return (
                <mesh
                  key={idx}
                  position={[Math.cos(a) * 2.1, Math.sin(idx) * 0.45, Math.sin(a) * 2.1]}
                >
                  <cylinderGeometry args={[0.16, 0.16, 0.06, 8]} />
                  <meshToonMaterial color={idx === 0 ? '#C6FF3D' : '#FFD23F'} />
                </mesh>
              );
            })}
          </group>
        </group>
      </PlazaProp>
    </group>
  );
}
