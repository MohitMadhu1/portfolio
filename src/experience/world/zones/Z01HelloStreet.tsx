'use client';

import { useMemo, useRef, useState } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, type Group, TubeGeometry } from 'three';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function ZoneProp({
  s,
  lateral,
  yaw = 0,
  height = 0,
  children,
}: {
  s: number;
  lateral: number;
  yaw?: number;
  height?: number;
  children: React.ReactNode;
}) {
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    return {
      pos: planetPositionAt(s, lateral + offset.lateral, offset.elevation + height),
      quat: planetQuaternionAt(s, lateral + offset.lateral, yaw),
    };
  }, [s, lateral, yaw, height]);

  return (
    <group position={pos} quaternion={quat}>
      {children}
    </group>
  );
}

function PowerLineSpan({ s1, s2 }: { s1: number; s2: number }) {
  const wireGeo = useMemo(() => {
    const o1 = roadOffsetAtS(s1);
    const o2 = roadOffsetAtS(s2);
    const p1 = planetPositionAt(s1, -3.2 + o1.lateral, o1.elevation + 4.4);
    const p2 = planetPositionAt(s2, 3.2 + o2.lateral, o2.elevation + 4.4);
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    mid.normalize().multiplyScalar(mid.length() - 0.55); // catenary sag
    const curve = new CatmullRomCurve3([p1, mid, p2]);
    return new TubeGeometry(curve, 16, 0.025, 5, false);
  }, [s1, s2]);

  return (
    <mesh geometry={wireGeo}>
      <meshBasicMaterial color="#17161C" />
    </mesh>
  );
}

export function Z01HelloStreet() {
  const zone = ZONES[0];
  const sOf = (u: number) => zone.startS + u * zone.lengthS;

  const shutterRef = useRef<Group>(null);
  const windowGlowRef = useRef<Group>(null);
  const catRef = useRef<Group>(null);
  const crowsRef = useRef<Group>(null);
  const steamRef = useRef<Group>(null);
  const shirtsRef = useRef<Group>(null);
  const [chaiHearts, setChaiHearts] = useState(0);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const u = Math.max(0, Math.min(1, (s - zone.startS) / zone.lengthS));
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // House window switches off at u = 0.6
    if (windowGlowRef.current) {
      windowGlowRef.current.visible = u < 0.6;
    }

    // Chai stall shutter rolls open smoothly around u = 0.4
    if (shutterRef.current) {
      const openT = Math.max(0, Math.min(1, (u - 0.34) / 0.1));
      shutterRef.current.scale.y = Math.max(0.08, 1 - openT * 0.92);
      shutterRef.current.position.y = 1.45 + openT * 0.55;
    }

    // Kettle steam puffs
    if (steamRef.current) {
      steamRef.current.children.forEach((puff, idx) => {
        const phase = (t * 0.9 + idx * 0.33) % 1;
        puff.position.y = 1.15 + phase * 0.9;
        puff.position.x = Math.sin(t * 2 + idx) * 0.08;
        puff.scale.setScalar(0.08 + phase * 0.12);
      });
    }

    // Washing line shirts flap
    if (shirtsRef.current) {
      shirtsRef.current.children.forEach((shirt, idx) => {
        shirt.rotation.x = Math.sin(t * 3.2 + idx * 1.1) * 0.14;
      });
    }

    // Sleeping cat wakes at u = 0.3 and trots beside for ~3 m
    if (catRef.current) {
      const wakeT = Math.max(0, Math.min(1, (u - 0.28) / 0.18));
      catRef.current.position.z = -wakeT * 2.8;
      catRef.current.position.y = 0.72 + Math.abs(Math.sin(wakeT * Math.PI * 6)) * 0.12;
    }

    // Crows take off at u = 0.18 big moment
    if (crowsRef.current) {
      const flyT = Math.max(0, Math.min(1, (u - 0.18) / 0.18));
      crowsRef.current.position.y = 4.5 + flyT * 4.2;
      crowsRef.current.position.x = flyT * 3.5;
      crowsRef.current.rotation.z = flyT * 0.35;
    }
  });

  return (
    <group name="z01-hello-street-kit">
      {/* Hello Street green/white Indian street sign */}
      <ZoneProp s={sOf(0.07)} lateral={-2.5} yaw={0.3}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 2.2, 8]} />
          <meshToonMaterial color="#4A4A55" />
        </mesh>
        <mesh position={[0, 2.15, 0]}>
          <boxGeometry args={[1.65, 0.45, 0.08]} />
          <meshToonMaterial color="#2F9E44" />
        </mesh>
        <Text
          position={[0, 2.15, 0.05]}
          fontSize={0.14}
          color="#FFFFFF"
          anchorX="center"
          anchorY="middle"
        >
          HELLO STREET
        </Text>
      </ZoneProp>

      {/* Bamboo scaffolding for Zone 1 BlockTitle at u=0.18 */}
      <ZoneProp s={sOf(0.18)} lateral={-2.6}>
        <mesh position={[0, 2.4, 0]} rotation={[0, 0, 0.03]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 4.8, 7]} />
          <meshToonMaterial color="#C89D54" />
        </mesh>
      </ZoneProp>
      <ZoneProp s={sOf(0.18)} lateral={2.6}>
        <mesh position={[0, 2.4, 0]} rotation={[0, 0, -0.03]} castShadow>
          <cylinderGeometry args={[0.09, 0.11, 4.8, 7]} />
          <meshToonMaterial color="#C89D54" />
        </mesh>
      </ZoneProp>

      {/* Power poles + sagging catenary wires + 2 crows */}
      <ZoneProp s={sOf(0.14)} lateral={-3.2}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.12, 4.4, 8]} />
          <meshToonMaterial color="#6D6A75" />
        </mesh>
        <mesh position={[0.3, 4.25, 0]}>
          <boxGeometry args={[0.9, 0.1, 0.1]} />
          <meshToonMaterial color="#6D6A75" />
        </mesh>
      </ZoneProp>
      <ZoneProp s={sOf(0.22)} lateral={3.2}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.12, 4.4, 8]} />
          <meshToonMaterial color="#6D6A75" />
        </mesh>
      </ZoneProp>
      <PowerLineSpan s1={sOf(0.14)} s2={sOf(0.22)} />

      {/* Crows taking off at u=0.18 */}
      <ZoneProp s={sOf(0.18)} lateral={-0.6}>
        <group ref={crowsRef} position={[0, 4.5, 0]}>
          {[-0.35, 0.35].map((cx, i) => (
            <group key={i} position={[cx, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.24, 0.16, 0.3]} />
                <meshBasicMaterial color="#17161C" />
              </mesh>
              <mesh position={[0.18, 0.06, 0]} rotation={[0, 0, 0.3]}>
                <boxGeometry args={[0.22, 0.04, 0.16]} />
                <meshBasicMaterial color="#17161C" />
              </mesh>
            </group>
          ))}
        </group>
      </ZoneProp>

      {/* Mohit's two-storey pastel yellow house (L6.4, u=0.25) */}
      <ZoneProp s={sOf(0.25)} lateral={-6.4} yaw={0.05}>
        {/* Main 2-storey body (slightly crooked 1.5 deg) */}
        <group rotation={[0, 0, 0.025]}>
          <mesh position={[0, 2.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.2, 4.4, 3.8]} />
            <meshToonMaterial color="#F7E396" />
          </mesh>
          {/* Rooftop parapet + water tank */}
          <mesh position={[0, 4.55, 0]} castShadow>
            <boxGeometry args={[4.4, 0.3, 4.0]} />
            <meshToonMaterial color="#D9C272" />
          </mesh>
          <mesh position={[-1.0, 5.2, -0.6]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 1.0, 10]} />
            <meshToonMaterial color="#232D4B" />
          </mesh>
          {/* Balcony + potted tulsi */}
          <mesh position={[2.25, 2.2, 0]} castShadow>
            <boxGeometry args={[0.7, 0.55, 2.2]} />
            <meshToonMaterial color="#E6C66A" />
          </mesh>
          <mesh position={[2.3, 2.65, 0.5]}>
            <cylinderGeometry args={[0.16, 0.12, 0.28, 7]} />
            <meshToonMaterial color="#B5523B" />
          </mesh>
          <mesh position={[2.3, 2.95, 0.5]}>
            <icosahedronGeometry args={[0.24, 0]} />
            <meshToonMaterial color="#4CAF50" />
          </mesh>
          {/* Lit window with character portrait inside (turns off at u=0.6) */}
          <group ref={windowGlowRef} position={[2.12, 3.1, 0]}>
            <mesh>
              <boxGeometry args={[0.08, 0.9, 0.9]} />
              <meshBasicMaterial color="#FFD23F" />
            </mesh>
            {/* Stylised character silhouette portrait in window */}
            <mesh position={[0.05, 0.06, 0]}>
              <sphereGeometry args={[0.14, 10, 8]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            <mesh position={[0.05, -0.18, 0]}>
              <boxGeometry args={[0.04, 0.24, 0.34]} />
              <meshBasicMaterial color="#FF5A1F" />
            </mesh>
          </group>
          {/* Blue gate */}
          <mesh position={[2.14, 0.8, 0.8]}>
            <boxGeometry args={[0.1, 1.5, 1.1]} />
            <meshToonMaterial color="#2B6CFF" />
          </mesh>
        </group>
        {/* Rangoli (kolam) doorstep decal */}
        <mesh position={[2.8, 0.04, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.25, 0.55, 8]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>
        <mesh position={[2.8, 0.05, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.1, 0.25, 8]} />
          <meshBasicMaterial color="#FF5A1F" />
        </mesh>
      </ZoneProp>

      {/* Low wall + waking cat at u=0.30 */}
      <ZoneProp s={sOf(0.3)} lateral={-3.4}>
        <mesh position={[0, 0.32, 0]} castShadow>
          <boxGeometry args={[0.35, 0.64, 3.2]} />
          <meshToonMaterial color="#D9C59B" />
        </mesh>
        <group ref={catRef} position={[0, 0.72, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.22, 0.42]} />
            <meshToonMaterial color="#F6A21A" />
          </mesh>
          <mesh position={[0, 0.14, -0.18]}>
            <sphereGeometry args={[0.12, 8, 8]} />
            <meshToonMaterial color="#F6A21A" />
          </mesh>
        </group>
      </ZoneProp>

      {/* Neighbour pink house + washing line with 3 flapping T-shirts (R6.2, u=0.32) */}
      <ZoneProp s={sOf(0.32)} lateral={6.2}>
        <mesh position={[0, 1.8, 0]} rotation={[0, 0, -0.025]} castShadow>
          <boxGeometry args={[3.8, 3.6, 3.6]} />
          <meshToonMaterial color="#F6B8C8" />
        </mesh>
        <group ref={shirtsRef} position={[-2.2, 2.35, 0]}>
          {[
            { z: -0.9, col: '#FF5A1F', label: 'FULL-STACK' },
            { z: 0, col: '#2B6CFF', label: 'BACKEND' },
            { z: 0.9, col: '#00B894', label: 'LLM' },
          ].map((item) => (
            <group key={item.label} position={[0, 0, item.z]}>
              <mesh castShadow>
                <boxGeometry args={[0.08, 0.68, 0.56]} />
                <meshToonMaterial color={item.col} />
              </mesh>
            </group>
          ))}
        </group>
      </ZoneProp>

      {/* Convex traffic mirror + stray orange cone (u=0.38) */}
      <ZoneProp s={sOf(0.38)} lateral={-2.3}>
        <mesh position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 2.3, 6]} />
          <meshToonMaterial color="#4A4A55" />
        </mesh>
        <mesh position={[0, 2.3, 0]} rotation={[0, 0.5, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.08, 16]} />
          <meshToonMaterial color="#FF5A1F" />
        </mesh>
      </ZoneProp>
      <ZoneProp s={sOf(0.41)} lateral={2.1}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <coneGeometry args={[0.2, 0.55, 10]} />
          <meshToonMaterial color="#FF5A1F" />
        </mesh>
      </ZoneProp>

      {/* Chai stall cart (R4.0, u=0.45) with English + Hindi + Gujarati sign + clickable chai break */}
      <ZoneProp s={sOf(0.45)} lateral={4.0} yaw={-0.32}>
        <group
          onClick={(e) => {
            e.stopPropagation();
            setChaiHearts((c) => c + 1);
          }}
        >
          {/* Cart body */}
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[2.1, 1.1, 1.2]} />
            <meshToonMaterial color="#C87D4B" />
          </mesh>
          {/* Canopy roof */}
          <mesh position={[0, 2.1, 0]} castShadow>
            <boxGeometry args={[2.3, 0.2, 1.4]} />
            <meshToonMaterial color="#FF5A1F" />
          </mesh>
          {/* Corner posts */}
          {[-0.95, 0.95].map((x) =>
            [-0.5, 0.5].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 1.55, z]}>
                <cylinderGeometry args={[0.04, 0.04, 1.0, 6]} />
                <meshToonMaterial color="#4A4A55" />
              </mesh>
            )),
          )}
          {/* Animated shutter */}
          <group ref={shutterRef} position={[0, 1.45, 0.58]}>
            <mesh>
              <boxGeometry args={[1.85, 0.9, 0.06]} />
              <meshToonMaterial color="#6F7380" />
            </mesh>
          </group>
          {/* Kettle + steam puffs */}
          <mesh position={[-0.4, 1.25, 0.1]} castShadow>
            <cylinderGeometry args={[0.16, 0.2, 0.28, 10]} />
            <meshToonMaterial color="#D6D3CB" />
          </mesh>
          <group ref={steamRef} position={[-0.4, 0, 0.1]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i}>
                <icosahedronGeometry args={[1, 0]} />
                <meshBasicMaterial color={chaiHearts > 0 ? '#FF4FD8' : '#FFFFFF'} />
              </mesh>
            ))}
          </group>
          {/* English + Hindi + Gujarati board */}
          <mesh position={[0, 2.38, 0.65]}>
            <boxGeometry args={[2.0, 0.42, 0.06]} />
            <meshBasicMaterial color="#17161C" />
          </mesh>
          <mesh position={[0, 2.38, 0.67]}>
            <boxGeometry args={[1.9, 0.34, 0.06]} />
            <meshBasicMaterial color="#F4F1E8" />
          </mesh>
          <Text
            position={[0, 2.38, 0.72]}
            fontSize={0.14}
            color="#17161C"
            anchorX="center"
            anchorY="middle"
          >
            CHAI · चाय · ચા
          </Text>
        </group>
      </ZoneProp>

      {/* Speed breaker across the road (u=0.52) */}
      <ZoneProp s={sOf(0.52)} lateral={0}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[3.2, 0.08, 0.38]} />
          <meshToonMaterial color="#FFC61A" />
        </mesh>
      </ZoneProp>

      {/* Banyan tree landmark with aerial roots (L11, u=0.58) */}
      <ZoneProp s={sOf(0.58)} lateral={-10.5}>
        <mesh position={[0, 2.5, 0]} castShadow>
          <cylinderGeometry args={[0.7, 1.0, 5.0, 9]} />
          <meshToonMaterial color="#7A4A2A" />
        </mesh>
        {/* Aerial roots */}
        {[-1.6, -0.9, 1.1, 1.7].map((rx, i) => (
          <mesh key={i} position={[rx, 2.0, (i % 2 === 0 ? 1 : -1) * 0.8]}>
            <cylinderGeometry args={[0.07, 0.09, 4.0, 6]} />
            <meshToonMaterial color="#6B4226" />
          </mesh>
        ))}
        {/* Wide leafy canopy */}
        <mesh position={[0, 5.6, 0]} castShadow>
          <icosahedronGeometry args={[3.4, 1]} />
          <meshToonMaterial color="#5DBB4A" />
        </mesh>
        <mesh position={[-2.0, 4.9, 0.8]} castShadow>
          <icosahedronGeometry args={[2.1, 1]} />
          <meshToonMaterial color="#7CCF5A" />
        </mesh>
        <mesh position={[2.1, 4.8, -0.6]} castShadow>
          <icosahedronGeometry args={[2.0, 1]} />
          <meshToonMaterial color="#4CAF50" />
        </mesh>
      </ZoneProp>

      {/* Temple-bell arch (R9, u=0.72) */}
      <ZoneProp s={sOf(0.72)} lateral={9.0} yaw={-0.4}>
        <mesh position={[-1.0, 1.8, 0]} castShadow>
          <boxGeometry args={[0.35, 3.6, 0.35]} />
          <meshToonMaterial color="#E69A5C" />
        </mesh>
        <mesh position={[1.0, 1.8, 0]} castShadow>
          <boxGeometry args={[0.35, 3.6, 0.35]} />
          <meshToonMaterial color="#E69A5C" />
        </mesh>
        <mesh position={[0, 3.65, 0]} castShadow>
          <boxGeometry args={[2.5, 0.45, 0.5]} />
          <meshToonMaterial color="#FF5A1F" />
        </mesh>
        <mesh position={[0, 3.1, 0]}>
          <coneGeometry args={[0.25, 0.45, 8]} />
          <meshToonMaterial color="#FFD23F" />
        </mesh>
      </ZoneProp>
    </group>
  );
}
