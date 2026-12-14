'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D, Vector3, type Group, type InstancedMesh, type Mesh, type MeshToonMaterial } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { toon } from '@/experience/street/materials';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { STOP_STAGE, type LandmarkKind } from './reveal';
import { PROP_HEIGHT, StopProp, type StopAnim } from './StopProps';

/** Drawn only this close (m along the road), so the street ahead shows what is coming. */
const DRAW_RANGE = 34;
const MARKER_Y = 1.85;
const MARKER_Y_PROJECT = 2.3;
const MARKER_Y_GARDEN = 2.0;
/** How high the envelope floats while its letter is being read. */
const OPEN_LIFT = 0.5;
const FOUND = '#A9AFB2';
const CREAM = '#F4F1E8';
const POLE = '#4A5256';
const CONFETTI = 28;
/** Stop scenes are built at about human scale, then enlarged so they read from the road. */
const PROP_SCALE = 1.6;
const CONFETTI_COLOURS = ['#FF5A1F', '#FFC857', '#3BB273', '#4C8DF6', '#B79CFF', '#FF8FA3'];

const dummy = new Object3D();
const tmp = new Vector3();

/**
 * A stop at the roadside: a small object whose shape says what kind of chapter it is, with a
 * floating envelope. Arriving opens the letter: the envelope rises, its flap lifts, the letter
 * slides up out of it and confetti bursts; every page turned puffs a little more.
 */
export function Landmark({
  id,
  s,
  reach,
  kind,
  side,
  accent,
  zoneId,
}: {
  zoneId: string;
  id: string;
  s: number;
  reach: number;
  kind: LandmarkKind;
  side: 'L' | 'R';
  accent: string;
}) {
  const root = useRef<Group>(null);
  const marker = useRef<Group>(null);
  const flap = useRef<Group>(null);
  const paper = useRef<Mesh>(null);
  const confetti = useRef<InstancedMesh>(null);
  const pop = useRef(0);
  const openK = useRef(0);
  const anim = useRef<StopAnim>({ k: 0, page: 0, found: false });
  const burst = useRef({ t: 99, page: -1, open: false });
  const parts = useRef<{ p: Vector3; v: Vector3; spin: Vector3; life: number }[]>([]);

  const { pos, quat } = useMemo(() => {
    // a little way past the reading spot, so the stop is in view while its letter is open
    const at = s + STOP_STAGE;
    const offset = roadOffsetAtS(at);
    const lat = (side === 'L' ? -1 : 1) * 2.9 + offset.lateral;
    return {
      pos: planetPositionAt(at, lat, offset.elevation),
      // turned a little toward the road, so the object faces the walker
      quat: planetQuaternionAt(at, lat, side === 'L' ? 0.5 : -0.5),
    };
  }, [s, side]);

  const mats = useMemo(
    () => ({
      accent: toon(accent),
      cream: toon(CREAM),
      pole: toon(POLE),
      // the envelope greys once read, so it gets its own materials
      envelope: toon(accent).clone(),
      flap: toon(accent).clone(),
      seal: toon('#C8102E'),
    }),
    [accent],
  );
  const propHeight = PROP_HEIGHT[zoneId];
  const baseY = propHeight
    ? propHeight * PROP_SCALE + 0.3
    : kind === 'project'
      ? MARKER_Y_PROJECT
      : kind === 'garden'
        ? MARKER_Y_GARDEN
        : MARKER_Y;

  useLayoutEffect(() => {
    const c = confetti.current;
    if (!c) return;
    parts.current = Array.from({ length: CONFETTI }, () => ({
      p: new Vector3(),
      v: new Vector3(),
      spin: new Vector3(),
      life: 0,
    }));
    const col = new Color();
    for (let i = 0; i < CONFETTI; i++) {
      c.setColorAt(i, col.set(CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]));
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      c.setMatrixAt(i, dummy.matrix);
    }
    c.instanceMatrix.needsUpdate = true;
    if (c.instanceColor) c.instanceColor.needsUpdate = true;
  }, []);

  useFrame((state, raw) => {
    const g = root.current;
    const m = marker.current;
    if (!g || !m) return;
    const st = usePortfolioStore.getState();
    const d = Math.abs(st.s - s);
    g.visible = d < DRAW_RANGE;
    if (!g.visible) {
      pop.current = 0;
      return;
    }
    const dt = Math.min(0.05, raw);
    // grows in as it comes into range
    pop.current = Math.min(1, pop.current + dt * 2.5);
    const e = 1 - Math.pow(1 - pop.current, 3);
    g.scale.setScalar(Math.max(0.001, e));

    const near = d <= reach + 1.5;
    const found = st.foundBeats.includes(id);
    const open = st.openBeatId === id;
    const t = state.clock.elapsedTime;

    const fire = (count: number, power: number) => {
      let n = 0;
      for (const q of parts.current) {
        if (n >= count) break;
        if (q.life > 0.25) continue;
        n++;
        q.life = 1 + Math.random() * 0.4;
        q.p.set(0, baseY + OPEN_LIFT, 0);
        const a = Math.random() * Math.PI * 2;
        const r = (0.6 + Math.random()) * power;
        q.v.set(Math.cos(a) * r, (1.6 + Math.random() * 1.4) * power, Math.sin(a) * r);
        q.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      }
    };

    // a burst on opening, a puff on each page turned
    const b = burst.current;
    if (open && !b.open) fire(CONFETTI, 1);
    else if (open && st.letterPage !== b.page) fire(10, 0.7);
    b.open = open;
    b.page = open ? st.letterPage : -1;

    openK.current += ((open ? 1 : 0) - openK.current) * Math.min(1, dt * 6);
    const k = openK.current;
    anim.current.k = k;
    anim.current.page = st.letterPage;
    anim.current.found = found;
    m.position.y = baseY + Math.sin(t * 2.2 + s) * 0.07 + (near && !found ? 0.1 : 0) + k * OPEN_LIFT;
    if (open) m.rotation.y += (0 - m.rotation.y) * Math.min(1, dt * 6);
    else m.rotation.y += dt * (near && !found ? 2.4 : 0.9);
    const want = (found && !open ? 0.75 : near ? 1.25 : 1) + k * 0.45;
    m.scale.setScalar(m.scale.x + (want - m.scale.x) * Math.min(1, dt * 8));
    // the flap lifts and the letter slides out while it is open; a read envelope stays ajar
    if (flap.current) flap.current.rotation.x = k * 2.5 + (found ? 0.5 : 0);
    if (paper.current) paper.current.position.set(0, 0.02 + k * 0.3, k * 0.045);
    const colour = found && !open ? FOUND : accent;
    mats.envelope.color.set(colour);
    mats.flap.color.set(colour);

    const c = confetti.current;
    if (c) {
      for (let i = 0; i < parts.current.length; i++) {
        const q = parts.current[i];
        if (q.life > 0) {
          q.life -= dt;
          q.v.y -= 6 * dt;
          q.p.addScaledVector(q.v, dt);
          dummy.position.copy(q.p);
          dummy.rotation.set(q.spin.x * t, q.spin.y * t, q.spin.z * t);
          dummy.scale.setScalar(Math.max(0, Math.min(1, q.life * 2)) * 1);
        } else {
          dummy.position.copy(tmp.set(0, -10, 0));
          dummy.scale.setScalar(0);
        }
        dummy.updateMatrix();
        c.setMatrixAt(i, dummy.matrix);
      }
      c.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={pos} quaternion={quat}>
      <group ref={root}>
        {propHeight ? (
          <group scale={PROP_SCALE}>
            <StopProp zoneId={zoneId} accent={accent} anim={anim} />
          </group>
        ) : (
          <Body kind={kind} mats={mats} />
        )}
        <group ref={marker} position={[0, baseY, 0]}>
          {/* the letter, tucked inside until it slides out */}
          <mesh ref={paper} position={[0, 0.02, 0]} material={mats.cream}>
            <boxGeometry args={[0.38, 0.26, 0.02]} />
          </mesh>
          <mesh material={mats.envelope}>
            <boxGeometry args={[0.46, 0.3, 0.06]} />
          </mesh>
          {/* the flap hinges on the top edge */}
          <group ref={flap} position={[0, 0.15, 0.032]}>
            {/* a flat triangle, point down, its top edge on the hinge */}
            <mesh material={mats.flap} position={[0, -0.072, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]}>
              <cylinderGeometry args={[0.24, 0.24, 0.02, 3, 1]} />
            </mesh>
          </group>
          <mesh material={mats.seal} position={[0, 0.03, 0.05]}>
            <sphereGeometry args={[0.045, 10, 8]} />
          </mesh>
        </group>
        <instancedMesh ref={confetti} args={[undefined, undefined, CONFETTI]} frustumCulled={false}>
          <boxGeometry args={[0.07, 0.07, 0.015]} />
          <meshBasicMaterial />
        </instancedMesh>
      </group>
    </group>
  );
}

function Body({
  kind,
  mats,
}: {
  kind: LandmarkKind;
  mats: { accent: MeshToonMaterial; cream: MeshToonMaterial; pole: MeshToonMaterial };
}) {
  switch (kind) {
    case 'project': // a project: a bigger screen on a stand, with a roof
      return (
        <>
          <mesh position={[0, 0.6, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.06, 0.09, 1.2, 6]} />
          </mesh>
          <mesh position={[0, 1.32, 0]} rotation={[-0.2, 0, 0]} material={mats.cream}>
            <boxGeometry args={[1.1, 0.72, 0.07]} />
          </mesh>
          <mesh position={[0, 1.32, 0.04]} rotation={[-0.2, 0, 0]} material={mats.accent}>
            <boxGeometry args={[0.96, 0.58, 0.02]} />
          </mesh>
          <mesh position={[0, 1.76, -0.05]} material={mats.accent}>
            <boxGeometry args={[1.24, 0.08, 0.3]} />
          </mesh>
        </>
      );
    case 'exhibit': // a feature: a little screen on a stand
      return (
        <>
          <mesh position={[0, 0.45, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.05, 0.07, 0.9, 6]} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[-0.25, 0, 0]} material={mats.cream}>
            <boxGeometry args={[0.78, 0.52, 0.06]} />
          </mesh>
          <mesh position={[0, 1.05, 0.035]} rotation={[-0.25, 0, 0]} material={mats.accent}>
            <boxGeometry args={[0.66, 0.4, 0.02]} />
          </mesh>
        </>
      );
    case 'stat': // a number: a column
      return (
        <>
          <mesh position={[0, 0.06, 0]} material={mats.cream}>
            <boxGeometry args={[0.55, 0.12, 0.55]} />
          </mesh>
          <mesh position={[0, 0.62, 0]} material={mats.accent}>
            <boxGeometry args={[0.36, 1.0, 0.36]} />
          </mesh>
          <mesh position={[0, 1.17, 0]} material={mats.cream}>
            <boxGeometry args={[0.46, 0.1, 0.46]} />
          </mesh>
        </>
      );
    case 'garden': // a skill group: its flower bed (ToolGarden) is the body; only the gem floats
      return null;
    case 'orbiters': // a skill set: a little globe with a ring
      return (
        <>
          <mesh position={[0, 0.4, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.05, 0.12, 0.8, 6]} />
          </mesh>
          <mesh position={[0, 1.02, 0]} material={mats.accent}>
            <icosahedronGeometry args={[0.26, 1]} />
          </mesh>
          <mesh position={[0, 1.02, 0]} rotation={[1.2, 0.3, 0]} material={mats.cream}>
            <torusGeometry args={[0.4, 0.03, 6, 24]} />
          </mesh>
        </>
      );
    case 'post': // a role: a post box
      return (
        <>
          <mesh position={[0, 0.4, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.05, 0.05, 0.8, 6]} />
          </mesh>
          <mesh position={[0, 0.98, 0]} material={mats.accent}>
            <boxGeometry args={[0.5, 0.38, 0.36]} />
          </mesh>
          <mesh position={[0, 0.98, 0.19]} material={mats.cream}>
            <boxGeometry args={[0.3, 0.06, 0.02]} />
          </mesh>
        </>
      );
    default: // a fact: a small board on two legs
      return (
        <>
          <mesh position={[-0.28, 0.45, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.035, 0.035, 0.9, 6]} />
          </mesh>
          <mesh position={[0.28, 0.45, 0]} material={mats.pole}>
            <cylinderGeometry args={[0.035, 0.035, 0.9, 6]} />
          </mesh>
          <mesh position={[0, 0.98, 0]} material={mats.cream}>
            <boxGeometry args={[0.8, 0.46, 0.06]} />
          </mesh>
          <mesh position={[0, 0.98, 0.035]} material={mats.accent}>
            <boxGeometry args={[0.8, 0.08, 0.02]} />
          </mesh>
        </>
      );
  }
}
