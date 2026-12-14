'use client';

import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

export function Accessories() {
  const headAccRef = useRef<Group>(null);
  const bodyAccRef = useRef<Group>(null);
  const lastZoneRef = useRef(0);
  const swapSpinRef = useRef(0);

  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const zoneU = usePortfolioStore((state) => state.zoneU);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, reducedMotion } = usePortfolioStore.getState();
    const { zone } = zoneAtS(s);

    if (zone.index !== lastZoneRef.current) {
      lastZoneRef.current = zone.index;
      if (!reducedMotion) swapSpinRef.current = 0.3;
    }
    if (swapSpinRef.current > 0) {
      swapSpinRef.current = Math.max(0, swapSpinRef.current - dt);
    }
    const spinAngle = (swapSpinRef.current / 0.3) * Math.PI * 2;
    if (headAccRef.current) headAccRef.current.rotation.y = spinAngle;
    if (bodyAccRef.current) bodyAccRef.current.rotation.y = spinAngle;
  });

  const activeAfterSwap = zoneU >= 0.05 || zoneIndex === 0;

  return (
    <group>
      {/* Head-mounted zone accessories */}
      <group ref={headAccRef} position={[0, 1.44, 0]}>
        {/* Zone 2: Graduation cap */}
        {zoneIndex === 1 && activeAfterSwap ? (
          <group position={[0, 0.21, 0]}>
            <mesh>
              <boxGeometry args={[0.36, 0.03, 0.36]} />
              <meshToonMaterial color="#17161C" />
            </mesh>
            <mesh position={[0.16, -0.08, 0.14]}>
              <cylinderGeometry args={[0.012, 0.018, 0.16, 6]} />
              <meshToonMaterial color="#FFC61A" />
            </mesh>
          </group>
        ) : null}

        {/* Zone 3: Broadcast boom mic */}
        {zoneIndex === 2 && activeAfterSwap ? (
          <mesh position={[0.16, -0.05, -0.14]} rotation={[0.4, 0.6, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.22, 6]} />
            <meshToonMaterial color="#E10600" />
          </mesh>
        ) : null}

        {/* Zone 4: Yellow hard hat */}
        {zoneIndex === 3 && activeAfterSwap ? (
          <group position={[0, 0.12, 0]}>
            <mesh>
              <sphereGeometry args={[0.23, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshToonMaterial color="#FFC61A" />
            </mesh>
            <mesh position={[0, 0.01, -0.08]}>
              <boxGeometry args={[0.34, 0.03, 0.32]} />
              <meshToonMaterial color="#FFC61A" />
            </mesh>
          </group>
        ) : null}

        {/* Zone 5: VR headset pushed up on forehead */}
        {zoneIndex === 4 && activeAfterSwap ? (
          <mesh position={[0, 0.12, -0.18]}>
            <boxGeometry args={[0.32, 0.12, 0.14]} />
            <meshToonMaterial color="#2EF2FF" />
          </mesh>
        ) : null}

        {/* Zone 8: Reading glasses */}
        {zoneIndex === 6 && activeAfterSwap ? (
          <group position={[0, 0.02, -0.21]}>
            <mesh position={[-0.07, 0, 0]}>
              <torusGeometry args={[0.045, 0.01, 6, 12]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            <mesh position={[0.07, 0, 0]}>
              <torusGeometry args={[0.045, 0.01, 6, 12]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
          </group>
        ) : null}
      </group>

      {/* Body-mounted zone accessories */}
      <group ref={bodyAccRef} position={[0, 0.96, 0]}>

        {/* Zone 7: Laptop under arm */}
        {zoneIndex === 5 && activeAfterSwap ? (
          <mesh position={[-0.27, -0.08, -0.02]} rotation={[0, 0, 0.1]}>
            <boxGeometry args={[0.05, 0.26, 0.34]} />
            <meshToonMaterial color="#3B3F52" />
          </mesh>
        ) : null}

        {/* Zone 9: Podium medal */}
        {zoneIndex === 8 && zoneU >= 0.2 ? (
          <mesh position={[0, 0.1, -0.22]}>
            <cylinderGeometry args={[0.06, 0.06, 0.02, 12]} />
            <meshToonMaterial color="#FFD23F" />
          </mesh>
        ) : null}

        {/* Zone 11: Glowing tool belt */}
        {zoneIndex === 7 && activeAfterSwap ? (
          <mesh position={[0, -0.2, 0]}>
            <cylinderGeometry args={[0.235, 0.235, 0.09, 14]} />
            <meshToonMaterial color="#3DDC97" />
          </mesh>
        ) : null}
      </group>
    </group>
  );
}
