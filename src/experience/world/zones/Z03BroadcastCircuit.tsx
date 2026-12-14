'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function BroadcastProp({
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

export function Z03BroadcastCircuit() {
  const zone = ZONES[2];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const dishRef = useRef<Group>(null);
  const f1CarRef = useRef<Group>(null);
  const leverRef = useRef<Group>(null);
  const onAirRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    if (dishRef.current) {
      dishRef.current.rotation.y = t * 0.6;
    }

    // F1 car loops round Pitwall track (u = 0.82)
    if (f1CarRef.current) {
      const a = t * 2.6 + u * 6;
      f1CarRef.current.position.set(Math.cos(a) * 2.2, 0.16, Math.sin(a) * 2.2);
      f1CarRef.current.rotation.y = -a - Math.PI / 2;
    }

    // Railway switching lever pulls automatically as you pass u = 0.38
    if (leverRef.current) {
      const pull = Math.max(0, Math.min(1, (u - 0.32) / 0.08));
      leverRef.current.rotation.z = -0.45 + pull * 0.9;
    }

    // ON AIR light box pulses at u = 0.45 big moment
    if (onAirRef.current) {
      const active = Math.abs(u - 0.45) < 0.12;
      const pulse = active ? 1 + Math.sin(t * 10) * 0.15 : 1;
      onAirRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group name="z03-broadcast-circuit-kit">
      {/* Race Start Gantry with 5 red lights (u = 0.05) */}
      <BroadcastProp s={sOf(0.05)} lateral={0}>
        <mesh position={[-2.4, 2.2, 0]} castShadow>
          <boxGeometry args={[0.35, 4.4, 0.35]} />
          <meshToonMaterial color="#5A5F6B" />
        </mesh>
        <mesh position={[2.4, 2.2, 0]} castShadow>
          <boxGeometry args={[0.35, 4.4, 0.35]} />
          <meshToonMaterial color="#5A5F6B" />
        </mesh>
        <mesh position={[0, 4.2, 0]} castShadow>
          <boxGeometry args={[5.4, 0.65, 0.5]} />
          <meshToonMaterial color="#2A2D36" />
        </mesh>
        {[-1.2, -0.6, 0, 0.6, 1.2].map((lx) => (
          <mesh key={lx} position={[lx, 4.2, 0.3]}>
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshBasicMaterial color="#E10600" />
          </mesh>
        ))}
      </BroadcastProp>

      {/* Glass Newsroom + Rotating Dish + ON AIR box (L7, u = 0.14) */}
      <BroadcastProp s={sOf(0.14)} lateral={-7.2}>
        <mesh position={[0, 3.6, 0]} castShadow>
          <boxGeometry args={[4.4, 7.2, 6.0]} />
          <meshToonMaterial color="#9BB4C8" />
        </mesh>
        <group ref={onAirRef} position={[2.3, 4.5, 0]}>
          <mesh>
            <boxGeometry args={[0.25, 0.8, 2.2]} />
            <meshBasicMaterial color="#E10600" />
          </mesh>
        </group>
        <group ref={dishRef} position={[0, 7.8, 0]}>
          <mesh rotation={[0.6, 0, 0]}>
            <coneGeometry args={[1.1, 0.7, 12]} />
            <meshToonMaterial color="#E4E7EE" />
          </mesh>
        </group>
      </BroadcastProp>

      {/* Cut-away 3-floor Team Workspaces dollhouse (R6.5, u = 0.22) */}
      <BroadcastProp s={sOf(0.22)} lateral={6.5}>
        {[0.8, 2.2, 3.6].map((y, floorIdx) => (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow>
              <boxGeometry args={[3.0, 1.2, 3.4]} />
              <meshToonMaterial color={floorIdx === 0 ? '#E9DCC6' : '#B8BDC7'} />
            </mesh>
            {/* Fuel credit gauge bar */}
            <mesh position={[-1.56, 0, 0]}>
              <boxGeometry args={[0.08, 0.7, 0.24]} />
              <meshBasicMaterial color="#E10600" />
            </mesh>
          </group>
        ))}
      </BroadcastProp>

      {/* Railway Turntable + Switching Lever (R5.2, u = 0.38) */}
      <BroadcastProp s={sOf(0.38)} lateral={5.2}>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[1.7, 1.8, 0.24, 18]} />
          <meshToonMaterial color="#5A5F6B" />
        </mesh>
        <group ref={leverRef} position={[-1.9, 0.4, 0]}>
          <mesh position={[0, 0.45, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.9, 6]} />
            <meshToonMaterial color="#E10600" />
          </mesh>
        </group>
      </BroadcastProp>

      {/* Live Monitors Wall (L5.2, u = 0.45) */}
      <BroadcastProp s={sOf(0.45)} lateral={-5.2} yaw={0.3}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <boxGeometry args={[0.35, 3.2, 4.4]} />
          <meshToonMaterial color="#2A2D36" />
        </mesh>
        {[-1.3, 0, 1.3].map((z) =>
          [1.5, 2.8].map((y) => (
            <mesh key={`${y}-${z}`} position={[0.2, y, z]}>
              <boxGeometry args={[0.05, 0.95, 1.05]} />
              <meshBasicMaterial color="#2EF2FF" />
            </mesh>
          )),
        )}
      </BroadcastProp>

      {/* Story Mode 6 glowing road panels (u = 0.56..0.64) */}
      {[0, 1, 2, 3, 4, 5].map((idx) => (
        <BroadcastProp key={idx} s={sOf(0.56 + idx * 0.014)} lateral={0}>
          <mesh position={[0, 0.08, 0]}>
            <boxGeometry args={[2.2, 0.04, 0.36]} />
            <meshBasicMaterial color={idx % 2 === 0 ? '#E10600' : '#FFFFFF'} />
          </mesh>
        </BroadcastProp>
      ))}

      {/* BCC Pitwall Leaderboard Tower + Loop Track + F1 Car (R8.5, u = 0.82) */}
      <BroadcastProp s={sOf(0.82)} lateral={8.5}>
        <mesh position={[0, 3.8, 0]} castShadow>
          <boxGeometry args={[1.6, 7.6, 1.6]} />
          <meshToonMaterial color="#232630" />
        </mesh>
        {['#E10600', '#FFD23F', '#2EF2FF', '#3DDC97'].map((col, idx) => (
          <mesh key={col} position={[-0.84, 1.8 + idx * 1.2, 0]}>
            <boxGeometry args={[0.08, 0.7, 1.2]} />
            <meshBasicMaterial color={col} />
          </mesh>
        ))}
        <mesh position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.2, 0.35, 6, 36]} />
          <meshToonMaterial color="#3A3D45" />
        </mesh>
        <group ref={f1CarRef}>
          <mesh castShadow>
            <boxGeometry args={[0.75, 0.24, 0.38]} />
            <meshToonMaterial color="#E10600" />
          </mesh>
        </group>
      </BroadcastProp>

      {/* Tall Lattice Broadcast Tower (mid band, L15, u = 0.65) */}
      <BroadcastProp s={sOf(0.65)} lateral={-14.0}>
        <mesh position={[0, 7.0, 0]} castShadow>
          <coneGeometry args={[1.5, 14.0, 4]} />
          <meshToonMaterial color="#B8BDC7" />
        </mesh>
        <mesh position={[0, 14.2, 0]}>
          <sphereGeometry args={[0.25, 8, 8]} />
          <meshBasicMaterial color="#E10600" />
        </mesh>
      </BroadcastProp>
    </group>
  );
}
