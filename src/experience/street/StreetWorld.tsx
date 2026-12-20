'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  type Group,
  type Material,
  Matrix4,
  Mesh as MeshClass,
  type Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, ZONES, zoneAtS } from '@/content/zones';
import { ZoneBeatsRenderer } from '@/experience/info/ZoneBeatsRenderer';
import { usePortfolioStore } from '@/experience/state/store';
import { planetDirectionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { BrandSet } from '@/experience/info/BrandSet';
import { buildLayout, type Placement, type PolePoint } from './layout';
import { KIT_COLORS, TINTED, toon } from './materials';

const KIT_URL = '/models/kit.glb';
/** Metres of street per baked prop chunk. */
const CHUNK_S = 8;
useGLTF.preload(KIT_URL);

/** Road lateral offset only (vertical dips are ignored so the street sits flush on the planet). */
function lat(s: number) {
  return roadOffsetAtS(s).lateral;
}

const tmpQ = new Quaternion();

function placementMatrix(p: { s: number; lateral: number; yaw: number; scale: number }, out: Matrix4) {
  const l = p.lateral + lat(p.s);
  tmpQ.copy(planetQuaternionAt(p.s, l, p.yaw));
  const pos = planetDirectionAt(p.s, l).multiplyScalar(PLANET_RADIUS);
  return out.compose(pos, tmpQ, new Vector3(p.scale, p.scale, p.scale));
}

function smooth01(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function zoneBlend(s: number) {
  const { zone, u } = zoneAtS(s);
  const next = ZONES[(zone.index + 1) % ZONES.length];
  const bs = Math.max(0.5, 1 - 6 / zone.lengthS);
  return { zone, next, t: smooth01((u - bs) / Math.max(1e-4, 1 - bs)) };
}

// ------------------------------------------------------------------ ground

function Ground() {
  const geo = useMemo(() => {
    const g = new SphereGeometry(PLANET_RADIUS - 0.02, 220, 120);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const v = new Vector3();
    const c = new Color();
    const c2 = new Color();
    const grass = new Color('#8CC86A');
    const grassDark = new Color('#6FAF5A');
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).normalize();
      let a = Math.atan2(-v.z, v.y);
      if (a < 0) a += Math.PI * 2;
      const s = (a / (Math.PI * 2)) * PLANET_CIRCUMFERENCE;
      const lateral = Math.asin(Math.max(-1, Math.min(1, v.x))) * PLANET_RADIUS - lat(s);
      const { zone, next, t } = zoneBlend(s);
      c.set(zone.palette.ground).lerp(c2.set(next.palette.ground), t);
      const al = Math.abs(lateral);
      // packed-earth near houses → grass further out, with painterly patches
      const patch = Math.sin(v.x * 37 + v.z * 23) * Math.cos(v.y * 29 - v.x * 17);
      const grassAmt = (n: number) => (n > 0.4 ? 0.45 : 0.85);
      const grassMix = smooth01((al - 9) / 8) * (grassAmt(zone.palette.night) + (grassAmt(next.palette.night) - grassAmt(zone.palette.night)) * t);
      c.lerp(patch > 0.1 ? grassDark : grass, grassMix);
      if (al > 3.3 && al < 9 && patch > 0.35) c.multiplyScalar(0.93);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = toon('#FFFFFF', 'ground-vc').clone();
    m.vertexColors = true;
    return m;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

// ------------------------------------------------------------------ road

type Strip = { x0: number; x1: number; h0: number; h1: number; color: (s: number) => Color; dash?: number };

function buildRoad(): BufferGeometry {
  const segs = 1400;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const asphalt = (s: number) => {
    const { zone, next, t } = zoneBlend(s);
    return new Color(zone.palette.road).lerp(new Color(next.palette.road), t);
  };
  const paving = (s: number) => {
    const { zone, next, t } = zoneBlend(s);
    const ground = new Color(zone.palette.ground).lerp(new Color(next.palette.ground), t);
    return new Color('#D9D2C3').lerp(ground, 0.35);
  };
  const curb = () => new Color('#EFEBE0');
  const white = () => new Color('#F4F1E8');
  const yellow = () => new Color('#F2C230');
  const strips: Strip[] = [
    { x0: -1.62, x1: 1.62, h0: 0.02, h1: 0.02, color: asphalt },
    { x0: -1.48, x1: -1.38, h0: 0.026, h1: 0.026, color: white },
    { x0: 1.38, x1: 1.48, h0: 0.026, h1: 0.026, color: white },
    { x0: -0.06, x1: 0.06, h0: 0.026, h1: 0.026, color: yellow, dash: 3 },
    // curbs: vertical face + top
    { x0: -1.62, x1: -1.62, h0: 0.17, h1: 0.0, color: curb },
    { x0: 1.62, x1: 1.62, h0: 0.0, h1: 0.17, color: curb },
    { x0: -1.84, x1: -1.62, h0: 0.17, h1: 0.17, color: curb },
    { x0: 1.62, x1: 1.84, h0: 0.17, h1: 0.17, color: curb },
    // sidewalks + outer skirt
    { x0: -3.4, x1: -1.84, h0: 0.15, h1: 0.15, color: paving },
    { x0: 1.84, x1: 3.4, h0: 0.15, h1: 0.15, color: paving },
    { x0: -3.4, x1: -3.4, h0: -0.3, h1: 0.15, color: paving },
    { x0: 3.4, x1: 3.4, h0: 0.15, h1: -0.3, color: paving },
  ];
  const right = new Vector3();
  for (const st of strips) {
    let base = -1;
    for (let i = 0; i <= segs; i += 1) {
      const s = (i / segs) * PLANET_CIRCUMFERENCE;
      if (st.dash && (s % st.dash) / st.dash > 0.5) {
        base = -1;
        continue;
      }
      const l = lat(s);
      const center = planetDirectionAt(s, l);
      const fwd = planetDirectionAt(s + 0.3, l).sub(center).normalize();
      right.crossVectors(fwd, center).normalize();
      const c = st.color(s);
      const n = pos.length / 3;
      for (const [x, h] of [
        [st.x0, st.h0],
        [st.x1, st.h1],
      ]) {
        const p = planetDirectionAt(s, l + x).multiplyScalar(PLANET_RADIUS + h);
        pos.push(p.x, p.y, p.z);
        col.push(c.r, c.g, c.b);
      }
      if (base >= 0) idx.push(base, base + 1, n, base + 1, n + 1, n);
      base = n;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function StreetRoad() {
  const geo = useMemo(() => buildRoad(), []);
  const mat = useMemo(() => {
    const m = toon('#FFFFFF', 'road-vc').clone();
    m.vertexColors = true;
    return m;
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

// ------------------------------------------------------------------ kit instancing

type KitPart = { geometry: BufferGeometry; materialName: string };

function useKitParts(): Record<string, KitPart[]> {
  const gltf = useGLTF(KIT_URL);
  return useMemo(() => {
    const out: Record<string, KitPart[]> = {};
    for (const child of gltf.scene.children) {
      const parts: KitPart[] = [];
      child.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh) parts.push({ geometry: m.geometry, materialName: (m.material as Material).name });
      });
      out[child.name] = parts;
    }
    return out;
  }, [gltf]);
}

/**
 * A stretch of street's props, baked into two static meshes (one that casts shadows, one that doesn't):
 * every placement's copy of every kit part, already moved into place, with its material colour
 * stored per vertex. One draw call per mesh per pass, instead of one per kit part (~1000 before).
 */
function ZoneKit({ placements, parts }: { placements: Placement[]; parts: Record<string, KitPart[]> }) {
  const meshes = useMemo(() => {
    const buckets = { cast: [] as [KitPart, Placement][], rest: [] as [KitPart, Placement][] };
    for (const p of placements) {
      const small = p.prop.length > 0 && !p.prop.startsWith('house') && p.prop !== 'banyan';
      const cast = !small || p.prop === 'power_pole' || p.prop === 'auto' || p.prop === 'vending';
      for (const part of parts[p.prop] ?? []) (cast ? buckets.cast : buckets.rest).push([part, p]);
    }
    const m4 = new Matrix4();
    const nm = new Matrix4();
    const v = new Vector3();
    const c = new Color();
    const out: Mesh[] = [];
    for (const [key, items] of Object.entries(buckets)) {
      if (!items.length) continue;
      let nVerts = 0;
      let nIdx = 0;
      for (const [part] of items) {
        const g = part.geometry;
        nVerts += g.attributes.position.count;
        nIdx += g.index ? g.index.count : g.attributes.position.count;
      }
      const pos = new Float32Array(nVerts * 3);
      const nor = new Float32Array(nVerts * 3);
      const col = new Float32Array(nVerts * 3);
      const idx = nVerts > 65535 ? new Uint32Array(nIdx) : new Uint16Array(nIdx);
      let vo = 0;
      let io = 0;
      for (const [part, p] of items) {
        const g = part.geometry;
        placementMatrix(p, m4);
        nm.copy(m4).invert().transpose();
        const tinted = TINTED.has(part.materialName);
        c.set(tinted ? p.tint[part.materialName as 'wall' | 'wall2' | 'accent'] : (KIT_COLORS[part.materialName] ?? '#CCCCCC'));
        const P = g.attributes.position;
        const N = g.attributes.normal;
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m4);
          pos[(vo + i) * 3] = v.x;
          pos[(vo + i) * 3 + 1] = v.y;
          pos[(vo + i) * 3 + 2] = v.z;
          if (N) v.fromBufferAttribute(N, i).transformDirection(nm);
          else v.set(0, 1, 0);
          nor[(vo + i) * 3] = v.x;
          nor[(vo + i) * 3 + 1] = v.y;
          nor[(vo + i) * 3 + 2] = v.z;
          col[(vo + i) * 3] = c.r;
          col[(vo + i) * 3 + 1] = c.g;
          col[(vo + i) * 3 + 2] = c.b;
        }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo;
        else for (let i = 0; i < P.count; i++) idx[io + i] = vo + i;
        vo += P.count;
        io += g.index ? g.index.count : P.count;
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
      geo.setAttribute('color', new Float32BufferAttribute(col, 3));
      geo.setIndex(new BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new MeshClass(geo, kitMaterial());
      mesh.castShadow = key === 'cast';
      mesh.receiveShadow = true;
      out.push(mesh);
    }
    return out;
  }, [placements, parts]);

  useEffect(() => () => meshes.forEach((m) => m.geometry.dispose()), [meshes]);
  return (
    <>
      {meshes.map((m) => (
        <primitive key={m.uuid} object={m} />
      ))}
    </>
  );
}

let kitMat: Material | null = null;
/** One shared toon material for every baked prop: white, tinted by the vertex colours. */
function kitMaterial() {
  if (!kitMat) {
    const m = toon('#FFFFFF', 'kit-vc').clone();
    m.vertexColors = true;
    kitMat = m;
  }
  return kitMat;
}

// ------------------------------------------------------------------ wires

function Wires({ poles, poleMatrix }: { poles: PolePoint[]; poleMatrix: (p: PolePoint) => Matrix4 }) {
  const geo = useMemo(() => {
    const tubes: BufferGeometry[] = [];
    // insulator tips in the pole's local frame (Blender x,z → three x,y)
    const tips = [new Vector3(-0.85, 7.8, 0), new Vector3(0, 7.8, 0), new Vector3(0.85, 7.8, 0)];
    const bySide = [-1, 1].map((side) => poles.filter((p) => p.side === side).sort((a, b) => a.s - b.s));
    const sag = (a: Vector3, b: Vector3, amount: number) => {
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const len = mid.length();
      mid.setLength(len - amount);
      return new CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setLength(a.clone().lerp(mid, 0.5).length() - amount * 0.3), mid, b.clone().lerp(mid, 0.5).setLength(b.clone().lerp(mid, 0.5).length() - amount * 0.3), b]);
    };
    for (const list of bySide) {
      for (let i = 0; i < list.length; i += 1) {
        const a = list[i];
        const b = list[(i + 1) % list.length];
        if (b.s <= a.s) continue;
        const ma = poleMatrix(a);
        const mb = poleMatrix(b);
        tips.forEach((t, k) => {
          if (k === 1 && i % 2) return;
          const pa = t.clone().applyMatrix4(ma);
          const pb = t.clone().applyMatrix4(mb);
          tubes.push(new TubeGeometry(sag(pa, pb, 0.55 + k * 0.08), 14, 0.016, 4, false));
        });
      }
    }
    // a few wires crossing the road between poles on opposite sides
    const left = bySide[0];
    const right = bySide[1];
    for (let i = 0; i < right.length; i += 2) {
      const r = right[i];
      const l = left.reduce((best, p) => (Math.abs(p.s - r.s) < Math.abs(best.s - r.s) ? p : best), left[0]);
      if (!l || Math.abs(l.s - r.s) > 6) continue;
      const pa = new Vector3(0.85, 7.0, 0).applyMatrix4(poleMatrix(r));
      const pb = new Vector3(-0.85, 7.0, 0).applyMatrix4(poleMatrix(l));
      tubes.push(new TubeGeometry(sag(pa, pb, 0.7), 16, 0.014, 4, false));
    }
    return tubes.length ? mergeGeometries(tubes) : new BufferGeometry();
  }, [poles, poleMatrix]);
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#23222C' }), []);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={mat} />;
}

// ------------------------------------------------------------------ world

function circularZoneDistance(a: number, b: number, total: number) {
  const d = Math.abs(a - b);
  return Math.min(d, total - d);
}

function Beats() {
  const zoneIndex = usePortfolioStore((st) => st.zoneIndex);
  const mounted = useMemo(
    () => ZONES.filter((z) => circularZoneDistance(z.index, zoneIndex, ZONES.length) <= 1),
    [zoneIndex],
  );
  return (
    <>
      {mounted.map((z) => (
        <ZoneBeatsRenderer key={z.id} zone={z} />
      ))}
      <BrandSet />
    </>
  );
}

export function StreetWorld() {
  const groupRef = useRef<Group>(null);
  const parts = useKitParts();
  const layout = useMemo(() => buildLayout(), []);
  // props baked in short stretches of street, so the ones behind the planet's curve can be skipped
  const chunks = useMemo(() => {
    const out = new Map<string, Placement[]>();
    for (const p of layout.placements) {
      const along = Math.floor((((p.s % PLANET_CIRCUMFERENCE) + PLANET_CIRCUMFERENCE) % PLANET_CIRCUMFERENCE) / CHUNK_S);
      // the far filler wraps round the planet's sides, so it gets its own chunks per side
      const band = Math.abs(p.lateral) < 20 ? 0 : Math.sign(p.lateral);
      const k = `${along}:${band}`;
      const list = out.get(k) ?? [];
      list.push(p);
      out.set(k, list);
    }
    return [...out.entries()];
  }, [layout]);
  const poleMatrix = useMemo(
    () => (p: PolePoint) =>
      placementMatrix({ s: p.s, lateral: p.lateral, yaw: p.side > 0 ? Math.PI / 2 : -Math.PI / 2, scale: 1 }, new Matrix4()),
    [],
  );

  useFrame(() => {
    if (groupRef.current) groupRef.current.rotation.x = usePortfolioStore.getState().s / PLANET_RADIUS;
  });

  return (
    <group position={[0, -PLANET_RADIUS, 0]}>
      <group ref={groupRef}>
        <Ground />
        <StreetRoad />
        {chunks.map(([k, list]) => (
          <ZoneKit key={k} placements={list} parts={parts} />
        ))}
        <Wires poles={layout.poles} poleMatrix={poleMatrix} />
        <Beats />
      </group>
    </group>
  );
}
