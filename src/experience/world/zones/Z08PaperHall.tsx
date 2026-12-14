'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, InstancedMesh, Object3D } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function HallProp({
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

const PAGE_FLOCK_COUNT = 36;

export function Z08PaperHall() {
  const zone = ZONES[7];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;
  const pagesRef = useRef<InstancedMesh>(null);
  const armsRef = useRef<Group>(null);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // Pages flock upward out of the open book sculpture at u = 0.15
    if (pagesRef.current) {
      const flockT = Math.max(0, Math.min(1, (u - 0.08) / 0.18));
      pagesRef.current.visible = flockT > 0.01 && flockT < 0.99;
      if (pagesRef.current.visible) {
        for (let i = 0; i < PAGE_FLOCK_COUNT; i += 1) {
          const angle = (i / PAGE_FLOCK_COUNT) * Math.PI * 2 + t * 0.6;
          const r = 0.6 + flockT * (2.4 + (i % 4) * 0.5);
          dummy.position.set(
            Math.cos(angle) * r,
            1.4 + flockT * (4.5 + (i % 5) * 0.6) + Math.sin(t * 4 + i) * 0.18,
            Math.sin(angle) * r,
          );
          dummy.rotation.set(t * 2 + i, angle, Math.sin(t * 3 + i) * 0.4);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          pagesRef.current.setMatrixAt(i, dummy.matrix);
        }
        pagesRef.current.instanceMatrix.needsUpdate = true;
      }
    }

    if (armsRef.current) {
      const swing = Math.max(0, Math.min(1, (u - 0.72) / 0.12));
      armsRef.current.rotation.y = (1 - swing) * 1.4;
    }
  });

  return (
    <group name="z08-paper-hall-kit">
      {/* Architrave colonnade gateway (u = 0.05) */}
      <HallProp s={sOf(0.05)} lateral={0}>
        <mesh position={[-3.2, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.4, 4.8, 12]} />
          <meshToonMaterial color="#E3DCCD" />
        </mesh>
        <mesh position={[3.2, 2.4, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.4, 4.8, 12]} />
          <meshToonMaterial color="#E3DCCD" />
        </mesh>
        <mesh position={[0, 5.0, 0]} castShadow>
          <boxGeometry args={[7.4, 0.7, 1.2]} />
          <meshToonMaterial color="#F1ECE2" />
        </mesh>
      </HallProp>

      {/* Colonnade columns down both sides */}
      {[0.2, 0.38, 0.56, 0.74].map((uVal) => (
        <group key={uVal}>
          <HallProp s={sOf(uVal)} lateral={-5.8}>
            <mesh position={[0, 2.4, 0]} castShadow>
              <cylinderGeometry args={[0.3, 0.35, 4.8, 12]} />
              <meshToonMaterial color="#E3DCCD" />
            </mesh>
          </HallProp>
          <HallProp s={sOf(uVal)} lateral={5.8}>
            <mesh position={[0, 2.4, 0]} castShadow>
              <cylinderGeometry args={[0.3, 0.35, 4.8, 12]} />
              <meshToonMaterial color="#E3DCCD" />
            </mesh>
          </HallProp>
        </group>
      ))}

      {/* Giant Open Book Sculpture + Flocking Pages (L4.8, u = 0.15) */}
      <HallProp s={sOf(0.15)} lateral={-4.8} yaw={0.3}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[2.0, 1.0, 1.4]} />
          <meshToonMaterial color="#CFC6B4" />
        </mesh>
        <mesh position={[-0.48, 1.12, 0]} rotation={[0, 0, -0.22]}>
          <boxGeometry args={[0.95, 0.08, 1.2]} />
          <meshToonMaterial color="#FFFDF8" />
        </mesh>
        <mesh position={[0.48, 1.12, 0]} rotation={[0, 0, 0.22]}>
          <boxGeometry args={[0.95, 0.08, 1.2]} />
          <meshToonMaterial color="#FFFDF8" />
        </mesh>
        <instancedMesh
          ref={pagesRef}
          args={[undefined, undefined, PAGE_FLOCK_COUNT]}
          visible={false}
        >
          <boxGeometry args={[0.28, 0.02, 0.38]} />
          <meshBasicMaterial color="#FFFDF8" />
        </instancedMesh>
      </HallProp>

      {/* Sri City <-> Bremen Signpost (R3.2, u = 0.80) */}
      <HallProp s={sOf(0.8)} lateral={3.2}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 2.6, 8]} />
          <meshToonMaterial color="#7A4A2A" />
        </mesh>
        <group ref={armsRef} position={[0, 2.2, 0]}>
          <mesh position={[-0.65, 0.15, 0]}>
            <boxGeometry args={[1.3, 0.28, 0.08]} />
            <meshToonMaterial color="#D14D72" />
          </mesh>
          <mesh position={[0.65, -0.15, 0]}>
            <boxGeometry args={[1.3, 0.28, 0.08]} />
            <meshToonMaterial color="#F1ECE2" />
          </mesh>
        </group>
      </HallProp>
    </group>
  );
}
