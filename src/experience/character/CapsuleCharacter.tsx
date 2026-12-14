'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshToonMaterial } from 'three';
import { ZONES, zoneAtS } from '@/content/zones';
import { synthAudio } from '@/experience/audio/synth';
import { speedStateFor } from '@/experience/input/progressPhysics';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';

export function CapsuleCharacter() {
  const rootRef = useRef<Group>(null);
  const rigRef = useRef<Group>(null);
  const legLRef = useRef<Group>(null);
  const legRRef = useRef<Group>(null);
  const armLRef = useRef<Group>(null);
  const armRRef = useRef<Group>(null);
  const headphonesRef = useRef<Group>(null);

  const phaseRef = useRef(0);
  const stepIndexRef = useRef(0);
  const faceYawRef = useRef(0);
  const jumpYRef = useRef(0);
  const jumpVelRef = useRef(0);
  const landSquashRef = useRef(0);
  const prevJumpNonceRef = useRef(0);

  const hoodieMat = useMemo(() => new MeshToonMaterial({ color: ZONES[0].palette.accent }), []);
  const colorA = useMemo(() => new Color(), []);
  const colorB = useMemo(() => new Color(), []);

  useEffect(() => {
    return () => {
      hoodieMat.dispose();
    };
  }, [hoodieMat]);

  useFrame((stateClock, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, v, jumpNonce, reducedMotion, soundOn } = usePortfolioStore.getState();

    // Handle jump trigger
    if (jumpNonce !== prevJumpNonceRef.current) {
      prevJumpNonceRef.current = jumpNonce;
      if (jumpYRef.current <= 0.001) {
        jumpVelRef.current = 6.2;
        jumpYRef.current = 0.002;
      }
    }

    // Jump physics + landing squash
    if (jumpYRef.current > 0) {
      jumpVelRef.current -= 19 * dt;
      jumpYRef.current += jumpVelRef.current * dt;
      if (jumpYRef.current <= 0) {
        jumpYRef.current = 0;
        jumpVelRef.current = 0;
        landSquashRef.current = 0.25;
      }
    }
    if (landSquashRef.current > 0) {
      landSquashRef.current = Math.max(0, landSquashRef.current - dt);
    }

    // Zone hoodie color blend
    const { zone, u } = zoneAtS(s);
    const nextZone = ZONES[(zone.index + 1) % ZONES.length];
    const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
    const blendT = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
    const smoothT = blendT * blendT * (3 - 2 * blendT);
    colorA.set(zone.palette.accent).lerp(colorB.set(nextZone.palette.accent), smoothT);
    hoodieMat.color.copy(colorA);

    // Road offset following
    const roadOffset = roadOffsetAtS(s);
    if (rootRef.current) {
      rootRef.current.position.set(roadOffset.lateral, roadOffset.elevation + jumpYRef.current, 0);

      // Turn 180 over ~0.4 s when direction flips beyond 0.3 m/s
      if (v > 0.3) faceYawRef.current = 0;
      else if (v < -0.3) faceYawRef.current = Math.PI;
      const targetYaw = faceYawRef.current;
      const yawLerp = reducedMotion ? 1 : Math.min(1, dt * 10);
      rootRef.current.rotation.y += (targetYaw - rootRef.current.rotation.y) * yawLerp;
    }

    const absV = Math.abs(v);
    const speedState = speedStateFor(absV);
    const stride =
      speedState === 'run' || speedState === 'zoom' ? 1.6 : speedState === 'jog' ? 1.1 : 0.7;
    if (absV > 0.15) {
      phaseRef.current += (absV / stride) * Math.PI * dt;
      const nextStep = Math.floor(phaseRef.current / Math.PI);
      if (nextStep !== stepIndexRef.current) {
        stepIndexRef.current = nextStep;
        if (soundOn && jumpYRef.current <= 0.001) {
          synthAudio.playFootstep(zone.footstep);
        }
      }
    }

    if (headphonesRef.current) {
      const onEars = zone.index > 0 || u >= 0.5;
      const targetY = onEars ? 1.48 : 1.2;
      const targetRotX = onEars ? 0 : 0.65;
      headphonesRef.current.position.y +=
        (targetY - headphonesRef.current.position.y) * Math.min(1, dt * 8);
      headphonesRef.current.rotation.x +=
        (targetRotX - headphonesRef.current.rotation.x) * Math.min(1, dt * 8);
    }

    const amp = Math.min(1, absV / 2.2);
    const swing = Math.sin(phaseRef.current) * 0.75 * amp;
    if (legLRef.current) legLRef.current.rotation.x = jumpYRef.current > 0 ? -0.45 : swing;
    if (legRRef.current) legRRef.current.rotation.x = jumpYRef.current > 0 ? 0.35 : -swing;
    if (armLRef.current) armLRef.current.rotation.x = -swing * 0.75;
    if (armRRef.current) armRRef.current.rotation.x = swing * 0.75;

    if (rigRef.current) {
      const leanDeg = Math.min(12, absV * 1.5);
      const bob =
        absV > 0.15
          ? Math.abs(Math.sin(phaseRef.current)) * 0.06 * amp
          : Math.sin(stateClock.clock.elapsedTime * 2.2) * 0.012;
      rigRef.current.position.y = bob;
      rigRef.current.rotation.x = -(leanDeg * Math.PI) / 180;
      rigRef.current.rotation.z = roadOffset.rollRad;

      const squashT = landSquashRef.current / 0.25;
      const scaleY = squashT > 0 ? 1 - Math.sin(squashT * Math.PI) * 0.1 : 1;
      const invXZ = 1 / Math.sqrt(scaleY);
      rigRef.current.scale.set(invXZ, scaleY, invXZ);
    }
  });

  return (
    <group ref={rootRef}>
      <group ref={rigRef}>
        {/* Torso capsule (hoodie) */}
        <mesh position={[0, 0.96, 0]} material={hoodieMat} castShadow>
          <capsuleGeometry args={[0.22, 0.36, 8, 16]} />
        </mesh>

        {/* Backpack */}
        <mesh position={[0, 1.0, 0.23]} castShadow>
          <boxGeometry args={[0.32, 0.38, 0.16]} />
          <meshToonMaterial color="#D6D3CB" />
        </mesh>

        {/* Head + eyes facing -Z */}
        <mesh position={[0, 1.44, 0]} castShadow>
          <sphereGeometry args={[0.21, 16, 12]} />
          <meshToonMaterial color="#F2C29B" />
        </mesh>
        <mesh position={[-0.07, 1.46, -0.19]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color="#17161C" />
        </mesh>
        <mesh position={[0.07, 1.46, -0.19]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshBasicMaterial color="#17161C" />
        </mesh>

        {/* Headphones (neck in Zone 1 < 0.5, on ears >= 0.5) */}
        <group ref={headphonesRef} position={[0, 1.2, 0]} rotation={[0.65, Math.PI / 2, 0]}>
          <mesh>
            <torusGeometry args={[0.23, 0.028, 6, 18, Math.PI]} />
            <meshToonMaterial color="#2B2B33" />
          </mesh>
        </group>

        {/* Left & Right Legs */}
        <group ref={legLRef} position={[-0.1, 0.62, 0]}>
          <mesh position={[0, -0.31, 0]} castShadow>
            <capsuleGeometry args={[0.075, 0.42, 6, 12]} />
            <meshToonMaterial color="#232D4B" />
          </mesh>
        </group>
        <group ref={legRRef} position={[0.1, 0.62, 0]}>
          <mesh position={[0, -0.31, 0]} castShadow>
            <capsuleGeometry args={[0.075, 0.42, 6, 12]} />
            <meshToonMaterial color="#232D4B" />
          </mesh>
        </group>

        {/* Left & Right Arms */}
        <group ref={armLRef} position={[-0.29, 1.14, 0]}>
          <mesh position={[0, -0.22, 0]} material={hoodieMat} castShadow>
            <capsuleGeometry args={[0.06, 0.3, 6, 10]} />
          </mesh>
        </group>
        <group ref={armRRef} position={[0.29, 1.14, 0]}>
          <mesh position={[0, -0.22, 0]} material={hoodieMat} castShadow>
            <capsuleGeometry args={[0.06, 0.3, 6, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
