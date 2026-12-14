'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, InstancedMesh, Object3D } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function CampusProp({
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

const CAP_COUNT = 30;

export function Z02CampusQuad() {
  const zone = ZONES[1];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const barrierRef = useRef<Group>(null);
  const fanRef = useRef<Group>(null);
  const clockHandRef = useRef<Group>(null);
  const capsRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // Boom barrier lifts cleanly as character approaches gate (u = 0.04..0.14)
    if (barrierRef.current) {
      const lift = Math.max(0, Math.min(1, (u - 0.02) / 0.1));
      barrierRef.current.rotation.z = lift * 1.15;
    }

    // Classroom ceiling fan spins
    if (fanRef.current) {
      fanRef.current.rotation.y = t * 5.0;
    }

    // Clock tower hands spin forward 2024 -> 2028 near u = 0.88
    if (clockHandRef.current) {
      const spin = Math.max(0, Math.min(1, (u - 0.72) / 0.2)) * Math.PI * 8;
      clockHandRef.current.rotation.z = -spin;
    }

    // 30 graduation caps shoot up around 9.59 monument (u = 0.45..0.60)
    if (capsRef.current) {
      const burstT = Math.max(0, Math.min(1, (u - 0.42) / 0.18));
      const active = burstT > 0.01 && burstT < 0.99;
      capsRef.current.visible = active;
      if (active) {
        const arc = Math.sin(burstT * Math.PI);
        for (let i = 0; i < CAP_COUNT; i += 1) {
          const angle = (i / CAP_COUNT) * Math.PI * 2;
          const r = 1.2 + (i % 4) * 0.75 * burstT;
          dummy.position.set(
            Math.cos(angle) * r,
            1.0 + arc * (3.8 + (i % 5) * 0.6),
            Math.sin(angle) * r,
          );
          dummy.rotation.set(burstT * 5 + i, angle, burstT * 3);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          capsRef.current.setMatrixAt(i, dummy.matrix);
        }
        capsRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group name="z02-campus-quad-kit">
      {/* Campus Gate Arch + Security Cabin + Boom Barrier (u = 0.10) */}
      <CampusProp s={sOf(0.1)} lateral={-2.8}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <boxGeometry args={[0.9, 4.4, 0.9]} />
          <meshToonMaterial color="#B5523B" />
        </mesh>
      </CampusProp>
      <CampusProp s={sOf(0.1)} lateral={2.8}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <boxGeometry args={[0.9, 4.4, 0.9]} />
          <meshToonMaterial color="#B5523B" />
        </mesh>
        {/* Security cabin */}
        <mesh position={[1.4, 1.1, 0]} castShadow>
          <boxGeometry args={[1.6, 2.2, 1.6]} />
          <meshToonMaterial color="#E9DCC6" />
        </mesh>
        <group ref={barrierRef} position={[-0.4, 1.0, 0.5]}>
          <mesh position={[-1.9, 0, 0]}>
            <boxGeometry args={[3.8, 0.1, 0.1]} />
            <meshToonMaterial color="#FF5A1F" />
          </mesh>
        </group>
      </CampusProp>
      <CampusProp s={sOf(0.1)} lateral={0}>
        <mesh position={[0, 4.6, 0]} castShadow>
          <boxGeometry args={[6.8, 0.65, 1.1]} />
          <meshToonMaterial color="#D9C59B" />
        </mesh>
      </CampusProp>

      {/* Academic Block (3 floors, L6.8, u = 0.30) + Ceiling Fan */}
      <CampusProp s={sOf(0.3)} lateral={-6.8}>
        <mesh position={[0, 3.0, 0]} rotation={[0, 0, 0.02]} castShadow>
          <boxGeometry args={[4.4, 6.0, 6.2]} />
          <meshToonMaterial color="#E6D5B8" />
        </mesh>
        {/* Repeated window strip */}
        {[1.2, 2.8, 4.4].map((y) =>
          [-1.6, 0, 1.6].map((z) => (
            <mesh key={`${y}-${z}`} position={[2.24, y, z]}>
              <boxGeometry args={[0.08, 0.8, 0.95]} />
              <meshToonMaterial color="#4A6B82" />
            </mesh>
          )),
        )}
        <group ref={fanRef} position={[1.2, 2.2, 0]}>
          <mesh>
            <boxGeometry args={[1.1, 0.04, 0.16]} />
            <meshToonMaterial color="#4A4A55" />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[1.1, 0.04, 0.16]} />
            <meshToonMaterial color="#4A4A55" />
          </mesh>
        </group>
      </CampusProp>

      {/* Library + Columns + Bicycle Rack (R6.6, u = 0.48) */}
      <CampusProp s={sOf(0.48)} lateral={6.6}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <boxGeometry args={[4.2, 4.4, 5.2]} />
          <meshToonMaterial color="#D9C59B" />
        </mesh>
        {[-1.6, 0, 1.6].map((z) => (
          <mesh key={z} position={[-2.4, 1.9, z]} castShadow>
            <cylinderGeometry args={[0.22, 0.25, 3.8, 10]} />
            <meshToonMaterial color="#F4F1E8" />
          </mesh>
        ))}
        {/* 30 Grad Caps Burst anchored above 9.59 monument */}
        <instancedMesh ref={capsRef} args={[undefined, undefined, CAP_COUNT]} visible={false}>
          <boxGeometry args={[0.42, 0.08, 0.42]} />
          <meshToonMaterial color="#17161C" />
        </instancedMesh>
      </CampusProp>

      {/* Cycle Rack (R3.5, u = 0.56) */}
      <CampusProp s={sOf(0.56)} lateral={3.5}>
        {[-0.9, -0.3, 0.3, 0.9].map((z, i) => (
          <group key={i} position={[0, 0.38, z]}>
            <mesh rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.32, 0.04, 6, 14]} />
              <meshToonMaterial color="#00B894" />
            </mesh>
          </group>
        ))}
      </CampusProp>

      {/* 14 m Landmark Clock Tower (R12, u = 0.88) */}
      <CampusProp s={sOf(0.88)} lateral={11.5}>
        <mesh position={[0, 6.5, 0]} castShadow>
          <boxGeometry args={[2.6, 13.0, 2.6]} />
          <meshToonMaterial color="#B5523B" />
        </mesh>
        <mesh position={[0, 13.8, 0]} castShadow>
          <coneGeometry args={[2.1, 2.4, 4]} />
          <meshToonMaterial color="#00B894" />
        </mesh>
        {/* Clock dial */}
        <mesh position={[-1.35, 10.6, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.95, 0.95, 0.12, 16]} />
          <meshBasicMaterial color="#F4F1E8" />
        </mesh>
        <group ref={clockHandRef} position={[-1.44, 10.6, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh position={[0, 0.32, 0]}>
            <boxGeometry args={[0.08, 0.65, 0.06]} />
            <meshBasicMaterial color="#17161C" />
          </mesh>
        </group>
      </CampusProp>
    </group>
  );
}
