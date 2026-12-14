'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Group, MeshToonMaterial } from 'three';
import { ZONES, zoneAtS } from '@/content/zones';
import { synthAudio } from '@/experience/audio/synth';
import { createOutlineHullMaterial } from '@/experience/fx/OutlineHull';
import { createInkToonMaterial } from '@/experience/fx/ToonMaterial';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';
import { Accessories } from './Accessories';
import { Charms } from './Charms';
import { computeLookAtAngles } from './LookAt';
import { resolveLocomotionState } from './useLocomotion';

export function Avatar() {
  const rootRef = useRef<Group>(null);
  const rigRef = useRef<Group>(null);
  const spineRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const legLRef = useRef<Group>(null);
  const legRRef = useRef<Group>(null);
  const wheelLegsRef = useRef<Group>(null);
  const armLRef = useRef<Group>(null);
  const armRRef = useRef<Group>(null);
  const headphonesRef = useRef<Group>(null);
  const stringsRef = useRef<Group>(null);
  const laptopRef = useRef<Group>(null);
  const crownRef = useRef<Group>(null);
  const umbrellaRef = useRef<Group>(null);

  const phaseRef = useRef(0);
  const stepIndexRef = useRef(0);
  const faceYawRef = useRef(0);
  const jumpYRef = useRef(0);
  const jumpVelRef = useRef(0);
  const landSquashRef = useRef(0);
  const prevJumpNonceRef = useRef(0);
  const prevBackflipNonceRef = useRef(0);
  const backflipRef = useRef(0);
  const idleTimeRef = useRef(0);
  const prevSRef = useRef(0);
  const lookYawRef = useRef(0);
  const lookPitchRef = useRef(0);

  const hoodieMat = useMemo(
    () =>
      createInkToonMaterial({
        color: ZONES[0].palette.accent,
        rimColor: '#FFFFFF',
        rimStrength: 0.25,
      }),
    [],
  );
  const soleMat = useMemo(() => new MeshToonMaterial({ color: ZONES[0].palette.accent }), []);
  const outlineMat = useMemo(() => createOutlineHullMaterial({ widthPx: 2.8 }), []);
  const colorA = useMemo(() => new Color(), []);
  const colorB = useMemo(() => new Color(), []);

  useEffect(() => {
    return () => {
      hoodieMat.dispose();
      soleMat.dispose();
      outlineMat.dispose();
    };
  }, [hoodieMat, soleMat, outlineMat]);

  useFrame((stateClock, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, v, jumpNonce, backflipNonce, reducedMotion, soundOn, eggs } =
      usePortfolioStore.getState();

    // Idle duration tracker (resets on movement or jump)
    if (Math.abs(s - prevSRef.current) > 0.005 || Math.abs(v) > 0.15) {
      idleTimeRef.current = 0;
    } else {
      idleTimeRef.current += dt;
    }
    prevSRef.current = s;

    if (backflipNonce !== prevBackflipNonceRef.current) {
      prevBackflipNonceRef.current = backflipNonce;
      backflipRef.current = 1.0;
      if (jumpYRef.current <= 0.001) {
        jumpVelRef.current = 7.2;
        jumpYRef.current = 0.002;
      }
    }
    if (backflipRef.current > 0) {
      backflipRef.current = Math.max(0, backflipRef.current - dt * 1.4);
    }

    if (jumpNonce !== prevJumpNonceRef.current) {
      prevJumpNonceRef.current = jumpNonce;
      idleTimeRef.current = 0;
      if (jumpYRef.current <= 0.001) {
        jumpVelRef.current = 6.2;
        jumpYRef.current = 0.002;
      }
    }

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

    // Zone hoodie & sneaker sole color lerp
    const { zone, u } = zoneAtS(s);
    const nextZone = ZONES[(zone.index + 1) % ZONES.length];
    const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
    const blendT = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
    const smoothT = blendT * blendT * (3 - 2 * blendT);
    colorA.set(zone.palette.accent).lerp(colorB.set(nextZone.palette.accent), smoothT);
    hoodieMat.color.copy(colorA);
    soleMat.color.copy(colorA);

    const roadOffset = roadOffsetAtS(s);
    if (rootRef.current) {
      rootRef.current.position.set(roadOffset.lateral, roadOffset.elevation + jumpYRef.current, 0);
      if (eggs.moonwalk) {
        faceYawRef.current = 0;
      } else if (v > 0.3) {
        faceYawRef.current = 0;
      } else if (v < -0.3) {
        faceYawRef.current = Math.PI;
      }
      const yawLerp = reducedMotion ? 1 : Math.min(1, dt * 10);
      rootRef.current.rotation.y += (faceYawRef.current - rootRef.current.rotation.y) * yawLerp;
    }

    if (crownRef.current) crownRef.current.visible = Boolean(eggs.crown);
    if (umbrellaRef.current) umbrellaRef.current.visible = Boolean(eggs.monsoon);

    const loco = resolveLocomotionState({
      s,
      v,
      idleSeconds: idleTimeRef.current,
      inAir: jumpYRef.current > 0.01,
    });

    const absV = Math.abs(v);
    if (absV > 0.15) {
      phaseRef.current += (absV / loco.strideLength) * Math.PI * dt;
      const nextStep = Math.floor(phaseRef.current / Math.PI);
      if (nextStep !== stepIndexRef.current) {
        stepIndexRef.current = nextStep;
        if (soundOn && jumpYRef.current <= 0.001) {
          synthAudio.playFootstep(zone.footstep);
        }
      }
    }

    const amp = Math.min(1, absV / 2.2);
    const swing = Math.sin(phaseRef.current) * 0.78 * amp;

    // Legs vs cartoon wheel legs (Zoom > 8 m/s)
    if (legLRef.current && legRRef.current && wheelLegsRef.current) {
      const showWheel = loco.isZoomWheel && !reducedMotion;
      legLRef.current.visible = !showWheel;
      legRRef.current.visible = !showWheel;
      wheelLegsRef.current.visible = showWheel;
      wheelLegsRef.current.rotation.x -= dt * 22;

      if (loco.isSitting) {
        legLRef.current.rotation.x = -1.35;
        legRRef.current.rotation.x = -1.35;
      } else if (jumpYRef.current > 0) {
        legLRef.current.rotation.x = -0.45;
        legRRef.current.rotation.x = 0.35;
      } else {
        legLRef.current.rotation.x = swing;
        legRRef.current.rotation.x = -swing;
      }
    }

    // Arms + upper-body beat clips
    if (armLRef.current && armRRef.current) {
      const t = stateClock.clock.elapsedTime;
      if (loco.isSitting) {
        armLRef.current.rotation.x = -0.9 + Math.sin(t * 14) * 0.08;
        armRRef.current.rotation.x = -0.9 + Math.cos(t * 14) * 0.08;
      } else if (loco.upperClip === 'wave') {
        armLRef.current.rotation.x = -swing * 0.75;
        armRRef.current.rotation.x = 0;
        armRRef.current.rotation.z = 2.4 + Math.sin(t * 10) * 0.35;
      } else if (loco.upperClip === 'point_right') {
        armLRef.current.rotation.x = -swing * 0.75;
        armRRef.current.rotation.z = 1.45;
      } else if (loco.upperClip === 'level_up_pose') {
        armLRef.current.rotation.z = -2.6;
        armRRef.current.rotation.z = 2.6;
      } else {
        armLRef.current.rotation.x = -swing * 0.78;
        armRRef.current.rotation.z = -0.1;
        armRRef.current.rotation.x = swing * 0.78;
        armRRef.current.rotation.z = 0.1;
      }
    }

    // Idle laptop prop
    if (laptopRef.current) {
      laptopRef.current.visible = loco.isSitting;
    }

    // Procedural look-at toward nearest info object within 12 m
    const targetLook = computeLookAtAngles(s, faceYawRef.current > 1.5);
    const lookAlpha = 1 - Math.exp(-5 * dt);
    lookYawRef.current += (targetLook.yawRad - lookYawRef.current) * lookAlpha;
    lookPitchRef.current += (targetLook.pitchRad - lookPitchRef.current) * lookAlpha;

    if (spineRef.current) {
      spineRef.current.rotation.y = lookYawRef.current * 0.35;
    }
    if (headRef.current) {
      headRef.current.rotation.y = lookYawRef.current * 0.65;
      headRef.current.rotation.x = lookPitchRef.current;
    }

    // Headphones neck -> ears at Zone 1 u = 0.5
    if (headphonesRef.current) {
      const onEars = zone.index > 0 || u >= 0.5;
      const targetY = onEars ? 1.44 : 1.18;
      const targetRotX = onEars ? 0 : 0.65;
      headphonesRef.current.position.y +=
        (targetY - headphonesRef.current.position.y) * Math.min(1, dt * 8);
      headphonesRef.current.rotation.x +=
        (targetRotX - headphonesRef.current.rotation.x) * Math.min(1, dt * 8);
    }

    // Hoodie strings spring bounce
    if (stringsRef.current) {
      stringsRef.current.rotation.x =
        Math.min(0.4, absV * 0.06) + Math.sin(stateClock.clock.elapsedTime * 5) * 0.05 * amp;
    }

    if (rigRef.current) {
      const leanDeg = loco.isSitting ? 8 : Math.min(12, absV * 1.5);
      const sitDrop = loco.isSitting ? -0.42 : 0;
      const bob =
        absV > 0.15
          ? Math.abs(Math.sin(phaseRef.current)) * 0.065 * amp
          : Math.sin(stateClock.clock.elapsedTime * 2.2) * 0.012;
      rigRef.current.position.y = bob + sitDrop;
      const flipSpin = backflipRef.current > 0 ? backflipRef.current * Math.PI * 2 : 0;
      rigRef.current.rotation.x = -(leanDeg * Math.PI) / 180 + flipSpin;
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
        <group ref={spineRef}>
          {/* Oversized hoodie torso */}
          <mesh position={[0, 0.96, 0]} material={hoodieMat} castShadow>
            <capsuleGeometry args={[0.23, 0.36, 8, 16]} />
          </mesh>
          <mesh position={[0, 0.96, 0]} material={outlineMat}>
            <capsuleGeometry args={[0.23, 0.36, 8, 16]} />
          </mesh>

          {/* Hoodie strings */}
          <group ref={stringsRef} position={[0, 1.18, -0.21]}>
            <mesh position={[-0.06, -0.09, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.18, 5]} />
              <meshBasicMaterial color="#F4F1E8" />
            </mesh>
            <mesh position={[0.06, -0.09, 0]}>
              <cylinderGeometry args={[0.012, 0.012, 0.18, 5]} />
              <meshBasicMaterial color="#F4F1E8" />
            </mesh>
          </group>

          {/* Light grey backpack + 15 reversible charms */}
          <mesh position={[0, 1.0, 0.24]} castShadow>
            <boxGeometry args={[0.34, 0.4, 0.17]} />
            <meshToonMaterial color="#D6D3CB" />
          </mesh>
          <mesh position={[0, 1.0, 0.24]} material={outlineMat}>
            <boxGeometry args={[0.34, 0.4, 0.17]} />
          </mesh>
          <Charms />
          <Accessories />

          {/* Head + short black hair + dot eyes & smile */}
          <group ref={headRef} position={[0, 1.44, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.21, 16, 12]} />
              <meshToonMaterial color="#F2C29B" />
            </mesh>
            <mesh material={outlineMat}>
              <sphereGeometry args={[0.21, 16, 12]} />
            </mesh>
            {/* Voluminous hair cap */}
            <mesh position={[0, 0.05, 0.01]} castShadow>
              <sphereGeometry args={[0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshToonMaterial color="#17161C" />
            </mesh>
            {/* Face: eyes + smile */}
            <mesh position={[-0.07, 0.02, -0.195]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            <mesh position={[0.07, 0.02, -0.195]}>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            <mesh position={[0, -0.055, -0.195]}>
              <boxGeometry args={[0.075, 0.016, 0.01]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            {/* Easter egg: 12-coin crown */}
            <group ref={crownRef} position={[0, 0.27, 0]} visible={false}>
              <mesh>
                <cylinderGeometry args={[0.13, 0.1, 0.1, 6]} />
                <meshToonMaterial color="#FFD23F" />
              </mesh>
            </group>
          </group>

          {/* Easter egg: Konami Monsoon umbrella */}
          <group ref={umbrellaRef} position={[0.34, 1.48, -0.1]} visible={false}>
            <mesh position={[0, -0.25, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.7, 6]} />
              <meshToonMaterial color="#17161C" />
            </mesh>
            <mesh position={[0, 0.15, 0]}>
              <coneGeometry args={[0.62, 0.25, 10]} />
              <meshToonMaterial color="#FF5A1F" />
            </mesh>
          </group>

          {/* Charcoal over-ear headphones */}
          <group ref={headphonesRef} position={[0, 1.18, 0]} rotation={[0.65, Math.PI / 2, 0]}>
            <mesh>
              <torusGeometry args={[0.235, 0.028, 6, 18, Math.PI]} />
              <meshToonMaterial color="#2B2B33" />
            </mesh>
            <mesh position={[0.23, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.065, 0.065, 0.05, 10]} />
              <meshToonMaterial color="#2B2B33" />
            </mesh>
            <mesh position={[-0.23, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.065, 0.065, 0.05, 10]} />
              <meshToonMaterial color="#2B2B33" />
            </mesh>
          </group>

          {/* Left & Right Arms */}
          <group ref={armLRef} position={[-0.29, 1.14, 0]}>
            <mesh position={[0, -0.22, 0]} material={hoodieMat} castShadow>
              <capsuleGeometry args={[0.062, 0.3, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.43, 0]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshToonMaterial color="#F2C29B" />
            </mesh>
          </group>
          <group ref={armRRef} position={[0.29, 1.14, 0]}>
            <mesh position={[0, -0.22, 0]} material={hoodieMat} castShadow>
              <capsuleGeometry args={[0.062, 0.3, 6, 10]} />
            </mesh>
            <mesh position={[0, -0.43, 0]}>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshToonMaterial color="#F2C29B" />
            </mesh>
          </group>
        </group>

        {/* Left & Right Cargo Joggers + White/Accent Sneakers */}
        <group ref={legLRef} position={[-0.1, 0.62, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.38, 6, 12]} />
            <meshToonMaterial color="#1E2744" />
          </mesh>
          <mesh position={[0, -0.54, -0.04]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.24]} />
            <meshToonMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0, -0.59, -0.04]} material={soleMat}>
            <boxGeometry args={[0.145, 0.03, 0.245]} />
          </mesh>
        </group>
        <group ref={legRRef} position={[0.1, 0.62, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.078, 0.38, 6, 12]} />
            <meshToonMaterial color="#1E2744" />
          </mesh>
          <mesh position={[0, -0.54, -0.04]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.24]} />
            <meshToonMaterial color="#FFFFFF" />
          </mesh>
          <mesh position={[0, -0.59, -0.04]} material={soleMat}>
            <boxGeometry args={[0.145, 0.03, 0.245]} />
          </mesh>
        </group>

        {/* Cartoon wheel legs at Zoom speed (> 8 m/s) */}
        <group ref={wheelLegsRef} position={[0, 0.32, 0]} visible={false}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.25, 0.06, 6, 14]} />
            <meshToonMaterial color="#1E2744" />
          </mesh>
        </group>

        {/* Idle Coder laptop (appears after 10 s idle) */}
        <group ref={laptopRef} position={[0, 0.56, -0.34]} visible={false}>
          <mesh>
            <boxGeometry args={[0.34, 0.025, 0.22]} />
            <meshToonMaterial color="#3B3F52" />
          </mesh>
          <mesh position={[0, 0.11, -0.1]} rotation={[-0.3, 0, 0]}>
            <boxGeometry args={[0.34, 0.22, 0.02]} />
            <meshBasicMaterial color="#2EF2FF" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
