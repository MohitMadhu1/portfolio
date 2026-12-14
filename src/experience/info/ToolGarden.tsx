'use client';

import { gardenBeds } from '@/content/cards';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  CylinderGeometry,
  Euler,
  type Group,
  type InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { toolMark } from '@/content/toolLogo';
import { usePortfolioStore } from '@/experience/state/store';
import { toon } from '@/experience/street/materials';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { gardenBedAt, type LandmarkItem } from './reveal';

/** Petal colour per bed, so each skill group reads as its own patch. */
const PETALS = ['#FF8FA3', '#FFC857', '#8EC5FF', '#B79CFF', '#7FD8A6', '#FF9F6E', '#F2A1E0'];
const STEM = '#4E9A4A';
const LEAF = '#6CBF5B';
const SOIL = '#7A5A43';
const DRAW_RANGE = 30;
const BLOSSOM_R = 0.29;
const PETAL_RING = 0.39;
const PETALS_PER_FLOWER = 6;
const BUD = 0.78;

// ------------------------------------------------------------------ logo atlas
const CELL = 128;
const GRID = 8;
let atlas: { texture: CanvasTexture; index: Map<string, number> } | null = null;

/** One texture holding every tool's logo on a white disc, drawn once on first use. */
function logoAtlas(tools: string[]) {
  if (atlas && tools.every((t) => atlas!.index.has(t))) return atlas;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CELL * GRID;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const index = new Map<string, number>();
  tools.forEach((name, i) => {
    const mark = toolMark(name);
    if (!mark || i >= GRID * GRID) return;
    index.set(name, i);
    const x = (i % GRID) * CELL;
    const y = Math.floor(i / GRID) * CELL;
    ctx.save();
    if (mark.kind === 'logo') {
      const size = CELL * 0.58;
      ctx.translate(x + (CELL - size) / 2, y + (CELL - size) / 2);
      ctx.scale(size / 24, size / 24);
      ctx.fillStyle = mark.colour;
      ctx.fill(new Path2D(mark.icon.path));
    } else {
      ctx.fillStyle = mark.colour;
      const s = CELL * 0.62;
      ctx.beginPath();
      ctx.roundRect(x + (CELL - s) / 2, y + (CELL - s) / 2, s, s, 12);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${mark.text.length > 2 ? 30 : 40}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(mark.text, x + CELL / 2, y + CELL / 2 + 2);
    }
    ctx.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  atlas = { texture, index };
  return atlas;
}

// ------------------------------------------------------------------ layout
type Flower = { pos: Vector3; height: number; yaw: number; tool: string };

/** Two rows behind the gem, staggered, tallest at the back. */
function layoutBed(tools: string[], side: number): Flower[] {
  const perRow = Math.ceil(tools.length / 2);
  return tools.map((tool, i) => {
    const row = i < perRow ? 0 : 1;
    const k = row === 0 ? i : i - perRow;
    const n = row === 0 ? perRow : tools.length - perRow;
    const z = (k - (n - 1) / 2) * 0.8 + (row ? 0.4 : 0);
    const x = side * (row ? 0.75 : 0);
    const height = 1.0 + row * 0.32 + ((i * 37) % 7) * 0.03;
    return { pos: new Vector3(x, 0, z), height, yaw: side < 0 ? 0.55 : -0.55, tool };
  });
}

const stemGeo = new CylinderGeometry(0.03, 0.045, 1, 5);
stemGeo.translate(0, 0.5, 0);
const leafGeo = new SphereGeometry(0.13, 6, 4);
const petalGeo = new SphereGeometry(0.15, 7, 5);
const moundGeo = new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);

/** The logo faces of one bed as a single mesh, UVs pointing into the atlas. */
function faceGeometry(flowers: Flower[], index: Map<string, number>): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const m = new Matrix4();
  const q = new Quaternion();
  const nm = new Vector3();
  for (const f of flowers) {
    const cell = index.get(f.tool) ?? 0;
    const col = cell % GRID;
    const row = Math.floor(cell / GRID);
    const disc = new CircleGeometry(BLOSSOM_R, 24).toNonIndexed();
    q.setFromEuler(new Euler(-0.18, f.yaw, 0, 'YXZ'));
    m.compose(new Vector3(f.pos.x, f.height, f.pos.z), q, new Vector3(1, 1, 1));
    disc.applyMatrix4(m);
    const p = disc.getAttribute('position');
    const n = disc.getAttribute('normal');
    const uv = disc.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      nm.set(n.getX(i), n.getY(i), n.getZ(i));
      normals.push(nm.x, nm.y, nm.z);
      // shrink to 92% of the cell so neighbouring logos never bleed in
      const u = 0.04 + uv.getX(i) * 0.92;
      const v = 0.04 + uv.getY(i) * 0.92;
      uvs.push((col + u) / GRID, 1 - (row + 1 - v) / GRID);
    }
    disc.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  g.computeBoundingSphere();
  return g;
}

/**
 * One skill group as a flower bed behind its gem: every tool is a flower whose face is its
 * logo. The bed stays in bud until its gem has been opened, then it blooms.
 */
function Bed({
  item,
  slot,
  page,
  petal,
  tools,
}: {
  item: LandmarkItem;
  slot: number;
  page: number;
  petal: string;
  tools: string[];
}) {
  const root = useRef<Group>(null);
  const stems = useRef<InstancedMesh>(null);
  const leaves = useRef<InstancedMesh>(null);
  const petals = useRef<InstancedMesh>(null);
  const bloom = useRef(BUD);
  const pop = useRef(0);
  const { s: at, side: sign } = gardenBedAt(item, slot);

  const { pos, quat, flowers, faces, faceMat } = useMemo(() => {
    // just past its stop, so reading the letter you see each bed bloom ahead of you
    const offset = roadOffsetAtS(at);
    const lat = sign * 3.2 + offset.lateral;
    const flowers = layoutBed(tools, sign);
    const { texture, index } = logoAtlas(tools);
    return {
      pos: planetPositionAt(at, lat, offset.elevation),
      quat: planetQuaternionAt(at, lat, 0),
      flowers,
      faces: faceGeometry(flowers, index),
      faceMat: new MeshBasicMaterial({ map: texture }),
    };
  }, [at, sign, tools]);

  useLayoutEffect(() => {
    const o = new Object3D();
    flowers.forEach((f, i) => {
      o.position.set(f.pos.x, 0, f.pos.z);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, f.height, 1);
      o.updateMatrix();
      stems.current!.setMatrixAt(i, o.matrix);
      for (let j = 0; j < 2; j++) {
        const dir = j ? 1 : -1;
        o.position.set(f.pos.x + dir * 0.08, f.height * (0.32 + 0.14 * j), f.pos.z);
        o.rotation.set(0, f.yaw, dir * 0.6);
        o.scale.set(1.3, 0.35, 0.7);
        o.updateMatrix();
        leaves.current!.setMatrixAt(i * 2 + j, o.matrix);
      }
      const face = new Quaternion().setFromEuler(new Euler(-0.18, f.yaw, 0, 'YXZ'));
      for (let j = 0; j < PETALS_PER_FLOWER; j++) {
        const a = (j / PETALS_PER_FLOWER) * Math.PI * 2;
        const local = new Vector3(Math.cos(a) * PETAL_RING, Math.sin(a) * PETAL_RING, -0.03).applyQuaternion(face);
        o.position.set(f.pos.x + local.x, f.height + local.y, f.pos.z + local.z);
        o.quaternion.copy(face);
        o.rotateZ(a);
        o.scale.set(1.25, 0.8, 0.35);
        o.updateMatrix();
        petals.current!.setMatrixAt(i * PETALS_PER_FLOWER + j, o.matrix);
      }
    });
    for (const m of [stems.current!, leaves.current!, petals.current!]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
  }, [flowers]);

  useFrame((state, raw) => {
    const g = root.current;
    if (!g) return;
    const st = usePortfolioStore.getState();
    g.visible = Math.abs(st.s - at) < DRAW_RANGE;
    if (!g.visible) {
      pop.current = 0;
      return;
    }
    const dt = Math.min(0.05, raw);
    pop.current = Math.min(1, pop.current + dt * 2);
    // bud until its page of the letter is reached, then bloom with a little overshoot
    const target = (st.letterSeen[item.id] ?? -1) >= page ? 1 : BUD;
    bloom.current += (target - bloom.current) * Math.min(1, dt * 5);
    const wobble = target === 1 ? Math.sin(state.clock.elapsedTime * 2.2) * 0.015 : 0;
    const s = (1 - Math.pow(1 - pop.current, 3)) * bloom.current;
    g.scale.set(s, s + wobble, s);
  });

  return (
    <group position={pos} quaternion={quat}>
      <mesh material={toon(SOIL)} geometry={moundGeo} scale={[0.95, 0.14, (tools.length / 4) * 0.8 + 0.5]} position={[sign * 0.38, -0.02, 0]} />
      <group ref={root}>
        <instancedMesh ref={stems} args={[stemGeo, toon(STEM), flowers.length]} />
        <instancedMesh ref={leaves} args={[leafGeo, toon(LEAF), flowers.length * 2]} />
        <instancedMesh ref={petals} args={[petalGeo, toon(petal), flowers.length * PETALS_PER_FLOWER]} />
        <mesh geometry={faces} material={faceMat} />
      </group>
    </group>
  );
}

/** Toolbox Market as a garden: one bed per skill group (a page of a Toolkit letter), just past its stop. */
export function ToolGarden({ items }: { items: { l: LandmarkItem; side: 'L' | 'R' }[] }) {
  const beds = useMemo(
    () =>
      items
        .flatMap(({ l }) =>
          gardenBeds(l.cards).map((g, slot) => ({ l, slot, page: g.page, tools: g.items.filter((t) => toolMark(t)) })),
        )
        .filter((b) => b.tools.length > 0),
    [items],
  );
  // one atlas for the whole garden, built from every tool in it
  useMemo(() => logoAtlas(beds.flatMap((b) => b.tools)), [beds]);
  return (
    <group>
      {beds.map((b, i) => (
        <Bed key={`${b.l.id}-${b.slot}`} item={b.l} slot={b.slot} page={b.page} petal={PETALS[i % PETALS.length]} tools={b.tools} />
      ))}
    </group>
  );
}
