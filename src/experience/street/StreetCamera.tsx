'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  type DirectionalLight,
  type HemisphereLight,
  type Object3D,
  PerspectiveCamera,
  Vector3,
} from 'three';
import { type CameraShot, chapterForZone } from '@/content/story';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, ZONES, zoneAtS } from '@/content/zones';
import { CUT_BLEND_IN, CUT_BLEND_OUT, usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';
import { LANDMARK_BY_ID, STOP_STAGE, landmarkSide } from '@/experience/info/reveal';

const ORBIT_POS = new Vector3(0, 29, 100); // framed for the 40 m planet
const PLANET_CENTER = new Vector3(0, -PLANET_RADIUS, 0);

function ease(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function smoother(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** cubic-bezier(0.5, 0, 0.1, 1): slow start, long soft landing. Used for every camera blend. */
function bezierEase(x: number) {
  const t = Math.max(0, Math.min(1, x));
  // solve the bezier's x(u) = t by bisection, then return y(u)
  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 18; i++) {
    u = (lo + hi) / 2;
    const bx = 3 * (1 - u) * (1 - u) * u * 0.5 + 3 * (1 - u) * u * u * 0.1 + u * u * u;
    if (bx < t) lo = u;
    else hi = u;
  }
  return 3 * (1 - u) * u * u + u * u * u;
}

/** `out` = between a and b by w, moving round the boy at `off` on an arc (angle, radius and height). */
function arcBlend(out: Vector3, a: Vector3, b: Vector3, off: number, w: number) {
  const ta = Math.atan2(a.x - off, a.z);
  let tb = Math.atan2(b.x - off, b.z);
  if (tb - ta > Math.PI) tb -= 2 * Math.PI;
  if (ta - tb > Math.PI) tb += 2 * Math.PI;
  const ra = Math.hypot(a.x - off, a.z);
  const rb = Math.hypot(b.x - off, b.z);
  const th = ta + (tb - ta) * w;
  // pulled in a little mid-swing, so the arc stays over the road and clear of the kerb's poles
  const rr = ra + (rb - ra) * w - Math.sin(Math.PI * w) * 0.9;
  return out.set(off + Math.sin(th) * rr, a.y + (b.y - a.y) * w, Math.cos(th) * rr);
}

const dA = new Vector3();
const dB = new Vector3();
/** Look-at point for `pos`: heading and tilt eased from look a (from aP) to look b (from bP). */
function aimBlend(out: Vector3, pos: Vector3, aP: Vector3, aT: Vector3, bP: Vector3, bT: Vector3, w: number) {
  dA.copy(aT).sub(aP).normalize();
  dB.copy(bT).sub(bP).normalize();
  const ya = Math.atan2(dA.x, dA.z);
  let yb = Math.atan2(dB.x, dB.z);
  if (yb - ya > Math.PI) yb -= 2 * Math.PI;
  if (ya - yb > Math.PI) yb += 2 * Math.PI;
  const yaw = ya + (yb - ya) * w;
  const pitch = Math.asin(dA.y) + (Math.asin(dB.y) - Math.asin(dA.y)) * w;
  const c = Math.cos(pitch);
  return out.set(pos.x + Math.sin(yaw) * c * 5, pos.y + Math.sin(pitch) * 5, pos.z + Math.cos(yaw) * c * 5);
}

/** Point on a circle round the boy: theta 0 = behind him (chase side), PI = in front of him. */
function around(out: Vector3, off: number, theta: number, r: number, h: number) {
  return out.set(off + Math.sin(theta) * r, h, Math.cos(theta) * r);
}

/**
 * Framing for a zone intro: a held shot of the boy with a slow drift (d grows 0..1 over ~10 s).
 * Each zone gets a different angle so arriving somewhere new feels distinct.
 */
function shotPose(shot: CameraShot, d: number, off: number, pos: Vector3, tgt: Vector3) {
  switch (shot) {
    case 'swing': // three-quarter front, eye level, drifting round
      around(pos, off, Math.PI * (0.76 + 0.06 * d), 3.9, 1.35);
      tgt.set(off, 0.7, 0);
      break;
    case 'craneUp': // over his shoulder, a little high, looking at the zone ahead
      around(pos, off, Math.PI * (0.16 + 0.03 * d), 4.6, 2.2 + 0.4 * d);
      tgt.set(off, -1.3, -7);
      break;
    case 'lowHero': // low, in front, looking up
      around(pos, off, Math.PI * (0.88 + 0.03 * d), 3.7, 0.5);
      tgt.set(off, 0.95, 0);
      break;
    case 'flyby': // three-quarter front from his other side
      around(pos, off, Math.PI * (1.24 - 0.05 * d), 4.0, 1.5);
      tgt.set(off, 0.7, 0);
      break;
    case 'dolly': // side profile, slow track
      around(pos, off, Math.PI * (0.5 + 0.06 * d), 4.1, 1.2);
      tgt.set(off, 0.65, -0.8);
      break;
  }
}

/**
 * Low chase camera like a third-person game: ~3.8 m behind and ~1.9 m up,
 * the boy in the lower-middle third and the street climbing over the planet's curve.
 * Also drives the sun so shadows stay crisp around the boy.
 */
export function StreetCamera() {
  const pointer = useRef({ x: 0, y: 0 });
  const pos = useMemo(() => new Vector3(0, 1.9, 3.8), []);
  const tgt = useMemo(() => new Vector3(0, 1.2, -6), []);
  const want = useMemo(() => new Vector3(), []);
  const shotP = useMemo(() => new Vector3(), []);
  const shotT = useMemo(() => new Vector3(), []);
  const wantT = useMemo(() => new Vector3(), []);
  const letterP = useMemo(() => new Vector3(), []);
  const letterT = useMemo(() => new Vector3(), []);
  const letterW = useRef(0);
  const letterSince = useRef(0);
  const letterSide = useRef(1);
  const sunRef = useRef<DirectionalLight>(null);
  const sunTarget = useRef<Object3D>(null);
  const hemiRef = useRef<HemisphereLight>(null);
  const dayHemi = useMemo(() => new Color('#C7D3F0'), []);
  const nightHemi = useMemo(() => new Color('#6E63C9'), []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const roll = useRef(0);

  useFrame((state, raw) => {
    const dt = Math.min(0.05, raw);
    const cam = state.camera as PerspectiveCamera;
    const st = usePortfolioStore.getState();
    const { s, v, introState, diveElapsed, reducedMotion } = st;
    const t = state.clock.elapsedTime;
    const aspect = state.size.width / Math.max(1, state.size.height);

    const off = roadOffsetAtS(s).lateral;
    const speed = Math.abs(v);
    const px = reducedMotion ? 0 : pointer.current.x;
    const py = reducedMotion ? 0 : pointer.current.y;
    const portrait = aspect < 0.9;

    // street-level chase pose
    const back = (portrait ? 5.0 : 4.3) + Math.min(1.2, speed * 0.15);
    // boy framed in the upper-middle so the dialogue box below never covers him
    want.set(off + px * 0.45, 2.35 + (portrait ? 0.35 : 0) - py * 0.15, back);
    wantT.set(off + px * 0.25, -0.7, -6.5);

    // outro: lift away to orbit over the last 2 m
    // outro: a slow crane up and away to orbit over the last 8 m
    const outro = Math.max(0, Math.min(1, (s - (PLANET_CIRCUMFERENCE - 8)) / 7.5));
    if (outro > 0) {
      const e = ease(outro);
      want.lerp(ORBIT_POS, e);
      wantT.lerp(PLANET_CENTER, e);
    }

    if (introState === 'loading' || introState === 'title') {
      const a = reducedMotion ? 0 : Math.sin(t * 0.12) * 0.35;
      pos.set(Math.sin(a) * 100, 29, Math.cos(a) * 100);
      tgt.copy(PLANET_CENTER).add(new Vector3(0, 6, 0));
    } else if (introState === 'diving') {
      const e = ease(diveElapsed / 2.8);
      pos.copy(ORBIT_POS).lerp(want, e);
      tgt.copy(PLANET_CENTER).lerp(wantT, Math.min(1, e * 1.15));
    } else {
      // zone intro cutscene: start it the first time the walk enters a zone
      // zone arrival: only the first zone opens with a narrated cutscene; the rest are
      // marked seen at once, so the walk never stops (Mohit's "why" line plays on the HUD)
      if (introState === 'walking' && !st.cutscene && !st.fastTravel?.active && !st.seenZones.includes(st.zoneIndex)) {
        if (chapterForZone(ZONES[st.zoneIndex].id)?.lines.length) st.startCutscene(st.zoneIndex);
        else st.markZoneSeen(st.zoneIndex);
      }
      const cs = usePortfolioStore.getState().cutscene;
      if (cs) usePortfolioStore.getState().stepCutscene(dt);
      // a letter is open: ease over to frame its stop beside the road, with a slow push-in
      const stop = st.openBeatId ? LANDMARK_BY_ID.get(st.openBeatId) : undefined;
      if (stop) {
        letterSide.current = landmarkSide(stop) === 'L' ? -1 : 1;
        letterSince.current += dt;
      } else letterSince.current = 0;
      // eases in to the letter's framing, and back out more slowly so leaving a stop glides
      const letterRate = stop ? 1.6 : 1.1;
      letterW.current += ((stop && !reducedMotion ? 1 : 0) - letterW.current) * Math.min(1, dt * letterRate);
      const lw = bezierEase(letterW.current);
      if (lw > 0.001) {
        const side = letterSide.current;
        const push = Math.min(1, letterSince.current / 8);
        letterP.set(off - side * 1.3, 2.95 - push * 0.2, (portrait ? 4.2 : 3.3) - push * 0.5);
        // aimed low, so the stop's scene stands in the open sky above the letter
        letterT.set(off + side * (portrait ? 1.1 : 1.7), -1.5, -STOP_STAGE - 1.2);
        want.lerp(letterP, lw);
        wantT.lerp(letterT, lw);
      }
      const k = 1 - Math.exp(-4.5 * dt);
      pos.lerp(want, k);
      tgt.lerp(wantT, k);
      if (cs && !reducedMotion) {
        const chapter = chapterForZone(ZONES[cs.zoneIndex].id);
        if (chapter) {
          shotPose(chapter.shot, Math.min(1, cs.t / 10), off, shotP, shotT);
          // smootherstep: an even swing in and out, no burst of speed in the middle
          const wIn = smoother(cs.t / CUT_BLEND_IN);
          const wOut = cs.release === null ? 0 : smoother((cs.t - cs.release) / CUT_BLEND_OUT);
          const w = wIn * (1 - wOut);
          // swing round him on an arc at a steady distance (a straight line from behind him to
          // in front of him would pass close by and whip the view round)
          arcBlend(pos, want, shotP, off, w);
          // and turn the view by its heading and tilt, not by sliding the point it looks at
          aimBlend(tgt, pos, want, wantT, shotP, shotT, w);
        }
      }
    }

    cam.position.copy(pos);
    cam.lookAt(tgt);
    // dev only: a test harness can record every camera frame to check transitions are smooth
    if (process.env.NODE_ENV !== 'production') {
      const rec = (window as unknown as { __camRec?: unknown[] }).__camRec;
      if (rec)
        rec.push([dt, pos.x, pos.y, pos.z, tgt.x, tgt.y, tgt.z, cam.fov, s, st.openBeatId ? 1 : 0, st.cutscene ? 1 : 0, introState]);
    }
    // road tilt, eased so it never snaps
    const rollWant = !reducedMotion && introState === 'walking' ? roadOffsetAtS(s).rollRad * 0.4 : 0;
    roll.current += (rollWant - roll.current) * Math.min(1, dt * 4);
    cam.rotation.z += roll.current;
    const fov = (portrait ? 70 : 62) + Math.min(8, Math.max(0, speed - 2) * 1.4);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 6);
      cam.updateProjectionMatrix();
    }

    // sun follows the boy so the shadow map stays sharp around him
    const sun = sunRef.current;
    if (sun && sunTarget.current) {
      sunTarget.current.position.set(off, 0, -4);
      sun.position.set(off - 9, 22, -14);
      sun.target = sunTarget.current;
      // dim and cool the light in night zones
      const { zone, u } = zoneAtS(s);
      const nextZone = ZONES[(zone.index + 1) % ZONES.length];
      const bs = Math.max(0.5, 1 - 6 / zone.lengthS);
      const kk = Math.max(0, Math.min(1, (u - bs) / Math.max(1e-4, 1 - bs)));
      const night =
        zone.palette.night + (nextZone.palette.night - zone.palette.night) * kk * kk * (3 - 2 * kk);
      sun.intensity = 2.4 * (1 - night * 0.7);
      sun.color.set('#FFF3DE').lerp(nightHemi, night * 0.5);
      if (hemiRef.current) {
        hemiRef.current.color.copy(dayHemi).lerp(nightHemi, night);
        hemiRef.current.intensity = 1.25 * (1 - night * 0.35);
      }
    }
  });

  return (
    <>
      <object3D ref={sunTarget} />
      {/* 1024² over a ±18 m box: about as sharp as the old 2048² over ±22, at a quarter of the
          cost of redrawing it every frame (the world turns under the sun as you walk) */}
      <directionalLight
        ref={sunRef}
        color="#FFF3DE"
        intensity={2.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
      <hemisphereLight ref={hemiRef} args={['#C7D3F0', '#9A8C84', 1.25]} />
    </>
  );
}
