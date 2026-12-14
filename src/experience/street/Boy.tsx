'use client';
/* eslint-disable react-hooks/immutability --
   react-three-fiber's useFrame loop mutates three.js objects (uniforms, mixer weights,
   renderer flags) every frame by design; React state would re-render 60×/s. */

import { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  AnimationMixer,
  type AnimationAction,
  type Bone,
  type Group,
  type Material,
  type Mesh,
  MeshToonMaterial,
  type MeshStandardMaterial,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { zoneAtS } from '@/content/zones';
import { synthAudio } from '@/experience/audio/synth';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';
import { toonGradient } from './materials';

const BOY_URL = '/models/mohit.glb';
useGLTF.preload(BOY_URL);

/** Model is 2.28 units tall; the street, camera and props are sized for a ~1.5 m lead. */
const SCALE = 0.64;
/** Ground speed (m/s, after SCALE) at which each loop's planted foot doesn't slide.
 * Measured in Blender: planted-foot speed 0.695 (walk) and 3.3 (run) units/s × SCALE. */
const WALK_SPEED = 0.695 * SCALE;
const JOG_SPEED = 3.3 * SCALE;

const CLIPS = ['Idle_A', 'Walking_A', 'Running_A', 'Waving'] as const;
type Clip = (typeof CLIPS)[number];

/**
 * Mohit: KayKit's Rogue (CC0, Kay Lousberg) with the Knight's head, recoloured in Blender
 * (tools/blender/build_mohit.py) and animated by KayKit Character Animations clips. On top of the clips sits a
 * small procedural layer, as in Messenger / Lil Gator Game: the head lags turns, the body leans
 * into speed changes, and the head wanders when idle.
 */
export function Boy() {
  const gltf = useGLTF(BOY_URL);
  const rootRef = useRef<Group>(null);

  const rig = useMemo(() => {
    const scene = cloneSkinned(gltf.scene);
    const grad = toonGradient();
    const made = new Map<string, Material>();
    scene.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const src = m.material as MeshStandardMaterial;
      m.castShadow = true;
      m.frustumCulled = false; // skinned bounds don't follow the animation
      let mat = made.get(src.name);
      if (!mat) {
        mat = new MeshToonMaterial({ color: src.map ? '#ffffff' : src.color, map: src.map ?? null, gradientMap: grad });
        mat.name = src.name;
        made.set(src.name, mat);
      }
      m.material = mat;
    });
    const mixer = new AnimationMixer(scene);
    const actions = {} as Record<Clip, AnimationAction>;
    for (const name of CLIPS) {
      const clip = gltf.animations.find((c) => c.name === name);
      if (!clip) throw new Error(`mohit.glb is missing clip ${name}`);
      const act = mixer.clipAction(clip);
      act.play();
      act.setEffectiveWeight(name === 'Idle_A' ? 1 : 0);
      actions[name] = act;
    }
    const bone = (n: string) => {
      const b = scene.getObjectByName(n) as Bone | undefined;
      if (!b) throw new Error(`mohit.glb is missing bone ${n}`);
      return b;
    };
    return { scene, mixer, actions, head: bone('head'), spine: bone('spine') };
  }, [gltf]);

  const anim = useRef({ back: 0, yaw: 0, prevV: 0, lean: 0, headLag: 0, talk: 0, amp: 0, run: 0, step: 0, jumpY: 0, jumpV: 0, nonce: 0, squash: 0 });

  useFrame((state, raw) => {
    const dt = Math.min(0.05, raw);
    const st = usePortfolioStore.getState();
    const a = anim.current;
    const { s, v, reducedMotion, soundOn } = st;
    const t = state.clock.elapsedTime;
    const speed = Math.abs(v);

    // --- clip weights: idle ↔ walk ↔ run by ground speed; a wave as each zone's intro starts
    a.amp += (Math.min(1, speed / 0.9) - a.amp) * Math.min(1, dt * 6);
    // hand over to the run before the walk would have to play absurdly fast
    a.run += (Math.min(1, Math.max(0, (speed - 0.8) / 1.0)) - a.run) * Math.min(1, dt * 4);
    const cs = st.cutscene;
    const waving = !!cs && cs.release === null && cs.line === 0 && cs.t > 0.5 && cs.t < 3.4;
    a.talk += ((waving ? 1 : 0) - a.talk) * Math.min(1, dt * 4);
    const { actions: A } = rig;
    const moving = a.amp;
    A.Walking_A.setEffectiveWeight(moving * (1 - a.run));
    A.Running_A.setEffectiveWeight(moving * a.run);
    A.Waving.setEffectiveWeight((1 - moving) * a.talk);
    A.Idle_A.setEffectiveWeight((1 - moving) * (1 - a.talk));
    // playback rate follows ground speed so the feet plant
    A.Walking_A.timeScale = Math.min(2.4, Math.max(0.35, speed / WALK_SPEED));
    A.Running_A.timeScale = Math.min(2.0, Math.max(0.6, speed / JOG_SPEED));
    rig.mixer.update(dt);

    // footsteps: two per loop
    const lead = a.run > 0.5 ? A.Running_A : A.Walking_A;
    const step = Math.floor((lead.time / lead.getClip().duration) * 2);
    if (step !== a.step) {
      a.step = step;
      if (soundOn && speed > 0.2 && a.jumpY <= 0) synthAudio.playFootstep(zoneAtS(s).zone.footstep);
    }

    // --- jump (space / click)
    if (st.jumpNonce !== a.nonce) {
      a.nonce = st.jumpNonce;
      if (a.jumpY <= 0) a.jumpV = 5.6;
    }
    if (a.jumpV !== 0 || a.jumpY > 0) {
      a.jumpV -= 18 * dt;
      a.jumpY = Math.max(0, a.jumpY + a.jumpV * dt);
      if (a.jumpY === 0) {
        a.jumpV = 0;
        a.squash = 1;
      }
    }
    a.squash = Math.max(0, a.squash - dt * 5);

    // --- procedural layer on top of the clips
    if (!reducedMotion) {
      const accel = (v - a.prevV) / Math.max(dt, 1e-3);
      a.lean += (Math.max(-1, Math.min(1, accel / 6)) - a.lean) * Math.min(1, dt * 5);
      rig.spine.rotateX(a.lean * 0.12); // tip forward speeding up, back when stopping
      const idleLook = (1 - moving) * (1 - a.talk) * Math.sin(t * 0.37) * 0.35;
      rig.head.rotateY(idleLook + a.headLag);
    }
    a.prevV = v;

    // --- place on the road at the planet's north pole, facing the walking direction
    const off = roadOffsetAtS(s);
    const root = rootRef.current;
    if (root) {
      root.position.set(off.lateral, 0.15 + a.jumpY, 0);
      // turn round only for a deliberate walk backwards, not small snap-to-sign corrections
      a.back = v < -1.6 ? a.back + dt : 0;
      if (v > 0.3) a.yaw = 0;
      else if (a.back > 0.5 && !st.eggs.moonwalk) a.yaw = Math.PI;
      const before = root.rotation.y;
      root.rotation.y += (a.yaw - root.rotation.y) * Math.min(1, dt * 9);
      // head trails the body's turn, then catches up
      a.headLag += (-(root.rotation.y - before) * 6 - a.headLag) * Math.min(1, dt * 8);
      const sq = a.squash;
      root.scale.set(SCALE * (1 + sq * 0.06), SCALE * (1 - sq * 0.08), SCALE * (1 + sq * 0.06));
    }
  });

  return (
    <group ref={rootRef}>
      {/* glTF characters face +Z; the street walks toward -Z */}
      <primitive object={rig.scene} rotation-y={Math.PI} />
    </group>
  );
}
