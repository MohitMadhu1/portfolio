'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function LabProp({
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

export function Z05XRLab() {
  const zone = ZONES[4];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const surgeryRef = useRef<Group>(null);
  const ghostHandsRef = useRef<Group>(null);
  const toleranceRingRef = useRef<Group>(null);
  const scannerRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    if (scannerRef.current) {
      scannerRef.current.position.y = 2.0 + Math.sin(t * 2.4) * 1.1;
    }

    if (surgeryRef.current) {
      surgeryRef.current.rotation.y = t * 0.9;
    }

    // 10 rehab gestures cycled cleanly by u (0.58..0.82)
    if (ghostHandsRef.current) {
      const gestPhase = Math.max(0, Math.min(1, (u - 0.56) / 0.24)) * Math.PI * 10;
      ghostHandsRef.current.children.forEach((hand, idx) => {
        hand.position.y = 1.8 + Math.sin(gestPhase + idx * 1.4) * 0.45;
        hand.rotation.z = Math.cos(gestPhase + idx) * 0.4;
      });
    }

    if (toleranceRingRef.current) {
      const adapt = 0.85 + 0.35 * Math.sin(u * Math.PI * 10);
      toleranceRingRef.current.scale.setScalar(adapt);
      toleranceRingRef.current.rotation.z = t * 0.8;
    }
  });

  return (
    <group name="z05-xr-lab-kit">
      {/* Scanner Entrance Arch (u = 0.05) */}
      <LabProp s={sOf(0.05)} lateral={0}>
        <mesh position={[-2.4, 2.0, 0]}>
          <boxGeometry args={[0.3, 4.0, 0.3]} />
          <meshToonMaterial color="#2A2660" />
        </mesh>
        <mesh position={[2.4, 2.0, 0]}>
          <boxGeometry args={[0.3, 4.0, 0.3]} />
          <meshToonMaterial color="#2A2660" />
        </mesh>
        <mesh position={[0, 4.0, 0]}>
          <boxGeometry args={[5.2, 0.4, 0.5]} />
          <meshToonMaterial color="#2EF2FF" />
        </mesh>
        <group ref={scannerRef} position={[0, 2.0, 0]}>
          <mesh>
            <boxGeometry args={[4.4, 0.06, 0.06]} />
            <meshBasicMaterial color="#2EF2FF" />
          </mesh>
        </group>
      </LabProp>

      {/* Tirumala AR Pod: hill + cyan wireframe gopuram (L6.5, u = 0.28) */}
      <LabProp s={sOf(0.28)} lateral={-6.5}>
        <mesh position={[0, 0.6, 0]} castShadow>
          <cylinderGeometry args={[2.2, 2.6, 1.2, 12]} />
          <meshToonMaterial color="#3B3486" />
        </mesh>
        <mesh position={[0, 2.3, 0]}>
          <coneGeometry args={[1.2, 2.4, 4]} />
          <meshBasicMaterial color="#2EF2FF" wireframe />
        </mesh>
      </LabProp>

      {/* Friendly Chatbot Kiosk Robot (R4.5, u = 0.36) */}
      <LabProp s={sOf(0.36)} lateral={4.5} yaw={-0.35}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[0.9, 1.8, 0.7]} />
          <meshToonMaterial color="#2EF2FF" />
        </mesh>
        <mesh position={[0, 2.0, 0]}>
          <sphereGeometry args={[0.42, 12, 10]} />
          <meshToonMaterial color="#FF4FD8" />
        </mesh>
      </LabProp>

      {/* Surgery XR Pod: operating table + floating organ hologram (R6.5, u = 0.46) */}
      <LabProp s={sOf(0.46)} lateral={6.5}>
        <mesh position={[0, 0.6, 0]} castShadow>
          <boxGeometry args={[2.0, 1.2, 3.0]} />
          <meshToonMaterial color="#2A2660" />
        </mesh>
        <group ref={surgeryRef} position={[0, 2.0, 0]}>
          <mesh>
            <torusKnotGeometry args={[0.52, 0.16, 48, 8]} />
            <meshBasicMaterial color="#FF4FD8" wireframe />
          </mesh>
        </group>
      </LabProp>

      {/* XR Rehab Pod: two 3 m ghost hands + adaptive tolerance ring (L7.2, u = 0.64) */}
      <LabProp s={sOf(0.64)} lateral={-7.2}>
        <group ref={ghostHandsRef}>
          <mesh position={[-0.9, 1.8, 0]}>
            <boxGeometry args={[0.65, 1.3, 0.25]} />
            <meshBasicMaterial color="#2EF2FF" wireframe />
          </mesh>
          <mesh position={[0.9, 1.8, 0]}>
            <boxGeometry args={[0.65, 1.3, 0.25]} />
            <meshBasicMaterial color="#2EF2FF" wireframe />
          </mesh>
        </group>
        <group ref={toleranceRingRef} position={[0, 2.2, 0]}>
          <mesh>
            <torusGeometry args={[1.6, 0.08, 8, 28]} />
            <meshBasicMaterial color="#FF4FD8" />
          </mesh>
        </group>
      </LabProp>

      {/* Server racks with glowing LEDs */}
      <LabProp s={sOf(0.76)} lateral={4.8}>
        <mesh position={[0, 1.3, 0]} castShadow>
          <boxGeometry args={[1.0, 2.6, 0.9]} />
          <meshToonMaterial color="#1A1440" />
        </mesh>
        {[0.6, 1.1, 1.6, 2.1].map((y) => (
          <mesh key={y} position={[-0.52, y, 0]}>
            <boxGeometry args={[0.04, 0.1, 0.6]} />
            <meshBasicMaterial color="#2EF2FF" />
          </mesh>
        ))}
      </LabProp>
    </group>
  );
}
