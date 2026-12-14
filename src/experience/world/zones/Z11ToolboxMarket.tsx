'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D } from 'three';
import { CV } from '@/content/cv';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function MarketProp({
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

const STALL_COLORS = ['#FF5A1F', '#00B894', '#0F9BD8', '#7C5CFF', '#B28CFF', '#FFC61A', '#3DDC97'];

export function Z11ToolboxMarket() {
  const zone = ZONES[10];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const tornadoRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const allSkills = useMemo(() => CV.skills.flatMap((c) => c.items), []);

  useEffect(() => {
    if (!tornadoRef.current) return;
    const col = new Color();
    allSkills.forEach((_, idx) => {
      col.set(STALL_COLORS[idx % STALL_COLORS.length]);
      tornadoRef.current!.setColorAt(idx, col);
    });
    if (tornadoRef.current.instanceColor) tornadoRef.current.instanceColor.needsUpdate = true;
  }, [allSkills]);

  useFrame((stateClock) => {
    if (!tornadoRef.current) return;
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const active = u >= 0.85 && u <= 0.99;
    tornadoRef.current.visible = active;
    if (!active) return;

    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;
    // Tornado lifts off shelves at u=0.85, swirls at u=0.90, snaps back by u=0.98
    const swell = Math.sin(Math.max(0, Math.min(1, (u - 0.85) / 0.14)) * Math.PI);

    allSkills.forEach((_, idx) => {
      const ring = idx % 3;
      const radius = 1.6 + ring * 0.65 * swell;
      const height = 0.8 + ring * 0.85 + Math.sin(t * 2.5 + idx) * 0.15;
      const angle = (idx / allSkills.length) * Math.PI * 6 + t * (1.8 + ring * 0.4);
      dummy.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      dummy.rotation.set(t + idx, angle, 0);
      dummy.scale.setScalar(0.18 + swell * 0.14);
      dummy.updateMatrix();
      tornadoRef.current!.setMatrixAt(idx, dummy.matrix);
    });
    tornadoRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="z11-toolbox-market-kit">
      {/* Steel gateway beam (u = 0.04) */}
      <MarketProp s={sOf(0.04)} lateral={0}>
        <mesh position={[-2.6, 2.2, 0]}>
          <boxGeometry args={[0.3, 4.4, 0.3]} />
          <meshToonMaterial color="#3F5A6E" />
        </mesh>
        <mesh position={[2.6, 2.2, 0]}>
          <boxGeometry args={[0.3, 4.4, 0.3]} />
          <meshToonMaterial color="#3F5A6E" />
        </mesh>
        <mesh position={[0, 4.3, 0]}>
          <boxGeometry args={[5.8, 0.45, 0.45]} />
          <meshToonMaterial color="#3DDC97" />
        </mesh>
      </MarketProp>

      {/* 7 Skill Stalls alternating L / R (u = 0.10..0.70) */}
      {CV.skills.map((cat, idx) => {
        const uVal = 0.1 + idx * 0.1;
        const side = idx % 2 === 0 ? -1 : 1;
        return (
          <MarketProp key={cat.id} s={sOf(uVal)} lateral={side * 5.2} yaw={side * -0.25}>
            {/* Stall counter */}
            <mesh position={[0, 0.5, 0]} castShadow>
              <boxGeometry args={[2.2, 1.0, 2.8]} />
              <meshToonMaterial color="#C9C2B4" />
            </mesh>
            {/* Striped awning */}
            <mesh position={[-side * 0.25, 2.25, 0]} rotation={[0, 0, side * 0.22]} castShadow>
              <boxGeometry args={[2.5, 0.18, 3.0]} />
              <meshToonMaterial color={STALL_COLORS[idx % STALL_COLORS.length]} />
            </mesh>
            {/* Skill item cubes on counter */}
            {cat.items.slice(0, 6).map((item, j) => (
              <mesh key={item} position={[0, 1.12, -1.0 + j * 0.4]}>
                <boxGeometry args={[0.24, 0.22, 0.24]} />
                <meshToonMaterial color="#F4F1E8" />
              </mesh>
            ))}
          </MarketProp>
        );
      })}

      {/* 51-item Skill Tornado InstancedMesh centered at u = 0.90 */}
      <MarketProp s={sOf(0.9)} lateral={0}>
        <instancedMesh
          ref={tornadoRef}
          args={[undefined, undefined, allSkills.length]}
          visible={false}
        >
          <boxGeometry args={[1, 0.7, 1]} />
          <meshToonMaterial />
        </instancedMesh>
      </MarketProp>
    </group>
  );
}
