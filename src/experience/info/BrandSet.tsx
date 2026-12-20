'use client';

import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { BrandId } from '@/content/brands';
import { toon } from '@/experience/street/materials';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { usePortfolioStore } from '@/experience/state/store';
import { LANDMARK_BY_ID, STOP_STAGE, landmarkSide } from './reveal';

/**
 * While a job's or project's page is open, the street around the stop is re-dressed for it:
 * that brand's own pieces rise out of the road and float overhead (Pitwall's leaderboard
 * columns, BeHooked's pixel cubes, AntiRAGing's notebook pages, MockBack's posters, the GNN's
 * node graph...). Turning the page sinks one set and raises the next, so the place itself
 * changes, not only its colour (the renderer recolours it as well).
 */

type Shape = 'box' | 'ball' | 'cyl' | 'ring' | 'star';
type Piece = {
  shape: Shape;
  /** Metres ahead of the reading spot, sideways (+ = the stop's side), and height of its base. */
  at: [ahead: number, side: number, up: number];
  size: [number, number, number];
  color: string;
  /** Tilt in radians (x, y, z). */
  rot?: [number, number, number];
  /** Floats: bob height (m); spins: radians per second about its own up axis. */
  bob?: number;
  spin?: number;
};

const cube = (n: number): [number, number, number] => [n, n, n];

const P = (shape: Shape, at: Piece['at'], size: Piece['size'], color: string, extra: Partial<Piece> = {}): Piece => ({
  shape,
  at,
  size,
  color,
  ...extra,
});

/** A small seeded random, so each brand's scatter is the same on every visit. */
function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

function scatter(n: number, seed: number, make: (r: () => number, i: number) => Piece): Piece[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => make(r, i));
}

/**
 * Where a piece can be seen while a letter is open (mapped from the letter camera: the letter
 * covers the middle of the screen, the brand's logo the top centre). Side is metres from the
 * road's centre toward the stop, ahead is metres past the stop, up is metres above the ground.
 *  - over the road (the screen's left): side -3..1, ahead 1..6, up 1.2..3;
 *  - the far kerb further on (left, standing): side -4.5..-3, ahead 5..11;
 *  - above the stop's buildings (the screen's right): side 5..10, ahead 1..7, up 1.5..3.5.
 */
function slot(r: () => number, i: number): [number, number, number] {
  return i % 2
    ? [1 + r() * 5, -3 + r() * 4, 1.2 + r() * 1.8]
    : [1 + r() * 6, 5 + r() * 5, 1.5 + r() * 2];
}

/** Node positions of the GNN's floating graph (ahead, side, up), and the links between them. */
const GRAPH_NODES: [number, number, number][] = [
  [1.5, -2.6, 1.6],
  [3, -0.6, 2.8],
  [4.5, -2.8, 2.2],
  [5.5, 0.4, 1.5],
  [2, 6, 2.4],
  [4, 8.5, 3.2],
  [6, 6.5, 2],
  [2.5, 9.5, 1.6],
];
const GRAPH_EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 2],
  [1, 3],
  [2, 3],
  [4, 5],
  [5, 6],
  [4, 6],
  [5, 7],
  [4, 7],
];

const SETS: Record<BrandId, Piece[]> = {
  // Pitwall: a leaderboard of columns along the far kerb (the leader in neon yellow), its
  // slanted yellow tab over the road, and a timing screen above the near side
  bcc: [
    ...[4.2, 3.6, 3.0, 2.5, 2.0, 1.6].map((h, i) =>
      P('box', [4.5 + i * 1.3, -4.4, 0], [1, h, 1], i === 0 ? '#EAFF00' : '#101111'),
    ),
    P('box', [2.5, -1.2, 2.2], [2.4, 0.6, 0.12], '#101111', { rot: [0, 0.5, -0.12], bob: 0.15 }),
    P('box', [4, 0.2, 2.9], cube(0.5), '#7EDCA9', { bob: 0.15, spin: 0.8 }),
    P('box', [3, 7.5, 2], [3.6, 2, 0.2], '#171919', { rot: [0, -0.9, 0], bob: 0.12 }),
    P('box', [3, 7.5, 3.15], [3.6, 0.32, 0.25], '#7EDCA9', { rot: [0, -0.9, 0], bob: 0.12 }),
    P('box', [3, 7.5, 1.55], [2.6, 0.14, 0.25], '#FF527F', { rot: [0, -0.9, 0], bob: 0.12 }),
  ],
  // BeHooked: its studio's pixels: big app-blue cubes either side and a cloud of small ones
  behooked: [
    P('box', [3, -1, 2.4], cube(1.4), '#1A5FFA', { rot: [0.3, 0.6, 0.2], bob: 0.25, spin: 0.3 }),
    P('box', [4, 7.5, 2.6], cube(1.3), '#1A9DFF', { rot: [0.5, 0.2, 0.4], bob: 0.25, spin: -0.3 }),
    ...scatter(16, 7, (r, i) =>
      P('box', slot(r, i), cube(0.25 + r() * 0.4), ['#1A5FFA', '#1A9DFF', '#0F0F0F', '#E6F0FF', '#2F6BFF'][Math.floor(r() * 5)], {
        rot: [r() * 3, r() * 3, r() * 3],
        bob: 0.15 + r() * 0.25,
        spin: (r() - 0.5) * 1.2,
      }),
    ),
  ],
  // the HCI Lab: a giant VR headset over the road, ringed in gold, gold orbs about
  hci: [
    P('box', [3, -0.8, 2.2], [1.9, 0.95, 0.9], '#1E4FC2', { rot: [0, 0.5, 0], bob: 0.2 }),
    P('box', [3, -0.8, 2.78], [1.6, 0.12, 0.6], '#F3F6FF', { rot: [0, 0.5, 0], bob: 0.2 }),
    P('ring', [3, -0.8, 2.2], cube(1.8), '#C8A85A', { rot: [Math.PI / 2.4, 0, 0], spin: 0.4 }),
    P('ring', [4, 7.5, 2.6], cube(1.1), '#1E4FC2', { rot: [Math.PI / 2.2, 0, 0.3], spin: -0.5 }),
    ...scatter(12, 11, (r, i) => P('ball', slot(r, i), cube(0.18 + r() * 0.14), i % 3 ? '#C8A85A' : '#F3F6FF', { bob: 0.3 })),
  ],
  // AntiRAGing: its notebook pages and sticky notes drifting about, and a giant pencil
  antiraging: [
    ...scatter(12, 23, (r, i) =>
      P('box', slot(r, i), [0.9, 1.15, 0.04], ['#F5F0E8', '#FFF3B0', '#B8D4E3'][i % 3], {
        rot: [(r() - 0.5) * 0.8, (r() - 0.5) * 1.6, (r() - 0.5) * 0.6],
        bob: 0.25,
        spin: (r() - 0.5) * 0.5,
      }),
    ),
    P('cyl', [3, 7.5, 2.4], [0.22, 3.2, 0.22], '#F2C94C', { rot: [0.3, 0, 1.0], bob: 0.2 }),
    P('cyl', [3, -1, 2.2], [0.2, 2.6, 0.2], '#E87461', { rot: [0.2, 0, -0.9], bob: 0.2 }),
  ],
  // MockBack: tilted zine posters along the kerb and the near side, pink and yellow stars
  mockback: [
    ...[
      [5.5, -3.6, '#FF1493', 0.15],
      [8, -3.8, '#FFED00', -0.2],
      [10.5, -3.6, '#00E5FF', 0.12],
      [1.5, 8, '#FF1493', -0.25],
    ].map(([a, sd, c, z]) =>
      P('box', [a as number, sd as number, 0.3], [1.8, 2.4, 0.1], c as string, {
        rot: [0, (sd as number) > 0 ? -1.0 : 0.9, z as number],
      }),
    ),
    ...scatter(12, 41, (r, i) =>
      P('star', slot(r, i), cube(0.25 + r() * 0.2), i % 2 ? '#FF1493' : '#FFED00', { bob: 0.25, spin: 1 + r() * 1.5 }),
    ),
  ],
  // the GNN: two node graphs floating either side, a node in each lit in the paper's red
  gnn: GRAPH_NODES.map(([a, sd, u], i) => P('ball', [a, sd, u], cube(0.26), i === 1 || i === 5 ? '#B31B1B' : '#1A1A1A')),
  // BillBhai: stacks of stock on the kerb, a giant till receipt on the near side, spinning coins
  billbhai: [
    ...[0, 1, 2].flatMap((col) =>
      [0, 1, 2 - (col % 2)].map((row) =>
        P('box', [5.5 + col * 1.0, -3.7, row * 0.85], cube(0.85), ['#DC3545', '#E8A838', '#1C1C24'][(col + row) % 3], {
          rot: [0, (col - 1) * 0.15, 0],
        }),
      ),
    ),
    P('box', [2.5, 7.8, 0.6], [1.3, 3.2, 0.04], '#F6E7CF', { rot: [0.1, -1.0, -0.08], bob: 0.12 }),
    ...scatter(12, 5, (r, i) =>
      P('cyl', slot(r, i), [0.32, 0.07, 0.32], '#E8A838', { rot: [Math.PI / 2, 0, 0], bob: 0.25, spin: 2 + r() }),
    ),
  ],
};

const GEO: Record<Shape, BufferGeometry> = {
  box: new BoxGeometry(1, 1, 1),
  ball: new SphereGeometry(1, 18, 12),
  cyl: new CylinderGeometry(1, 1, 1, 20),
  ring: new TorusGeometry(1, 0.09, 10, 40),
  star: new OctahedronGeometry(1),
};

/** Every piece is drawn this much larger than authored. */
const SCALE = 1;

const easeOutBack = (x: number) => {
  const c = 1.5;
  const t = Math.max(0, Math.min(1, x)) - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
};

type Placed = { piece: Piece; pos: Vector3; quat: Quaternion; lift: number };

/** World placement of one brand's pieces at a stop: each stands on the curved ground. */
function placeSet(brand: BrandId, s: number, sideSign: number): { pieces: Placed[]; edges: Placed[] } {
  const base = s + STOP_STAGE;
  const place = (ahead: number, side: number, up: number) => {
    const at = base + ahead;
    const off = roadOffsetAtS(at);
    const lat = off.lateral + side * sideSign;
    return { pos: planetPositionAt(at, lat, off.elevation + up), quat: planetQuaternionAt(at, lat) };
  };
  const pieces = SETS[brand].map((raw) => {
    const piece: Piece = { ...raw, size: [raw.size[0] * SCALE, raw.size[1] * SCALE, raw.size[2] * SCALE] };
    const { pos, quat } = place(piece.at[0], piece.at[1], piece.at[2] + (piece.shape === 'box' && piece.at[2] < 0.5 ? piece.size[1] / 2 : 0));
    // how far it sinks out of sight: below the ground by its own height and a little more
    return { piece, pos, quat, lift: piece.at[2] + piece.size[1] + 1.5 };
  });
  const edges: Placed[] = [];
  if (brand === 'gnn') {
    const up = new Vector3(0, 1, 0);
    for (const [a, b] of GRAPH_EDGES) {
      const A = pieces[a].pos;
      const B = pieces[b].pos;
      const dir = B.clone().sub(A);
      const len = dir.length();
      const quat = new Quaternion().setFromUnitVectors(up, dir.normalize());
      edges.push({
        piece: P('cyl', [0, 0, 0], [0.06 / SCALE, len / SCALE, 0.06 / SCALE], '#333333'),
        pos: A.clone().add(B).multiplyScalar(0.5),
        quat,
        lift: 8,
      });
    }
  }
  return { pieces, edges };
}

export function BrandSet() {
  const root = useRef<Group>(null);
  const rise = useRef(0);
  const nodes = useRef<(Group | null)[]>([]);
  const want = usePortfolioStore((st) => {
    const open = st.openBeatId ? LANDMARK_BY_ID.get(st.openBeatId) : undefined;
    const brand = open?.cards[Math.min(st.letterPage, open.cards.length - 1)]?.brand;
    return brand && open && !st.reducedMotion ? `${open.id}|${brand}` : '';
  });
  // what is on stage now: it swaps only once the previous set has sunk out of sight
  const [stage, setStage] = useState('');
  const placed = useMemo(() => {
    const [stopId, brand] = stage.split('|') as [string, BrandId];
    const stop = stopId ? LANDMARK_BY_ID.get(stopId) : undefined;
    if (!stop || !brand) return null;
    return placeSet(brand, stop.s, landmarkSide(stop) === 'L' ? -1 : 1);
  }, [stage]);

  useFrame((state, raw) => {
    const dt = Math.min(0.05, raw);
    const g = root.current;
    if (!g) return;
    // sink the old set before the new one may rise
    const target = want && want === stage ? 1 : 0;
    rise.current += (target - rise.current) * Math.min(1, dt * (target ? 1.6 : 6));
    if (target === 0 && rise.current < 0.02 && want !== stage) setStage(want);
    const k0 = rise.current;
    g.visible = k0 > 0.01 && !!placed;
    if (!placed || !g.visible) return;
    const t = state.clock.elapsedTime;
    const all = [...placed.pieces, ...placed.edges];
    all.forEach((p, i) => {
      const n = nodes.current[i];
      if (!n) return;
      // staggered: each piece rises a moment after the one before
      const k = easeOutBack(k0 * 1.5 - (i / all.length) * 0.5);
      const bob = (p.piece.bob ?? 0) * Math.sin(t * 1.3 + i * 1.7);
      n.position.set(0, (k - 1) * p.lift + bob * k, 0);
      if (p.piece.spin) n.rotation.y = t * p.piece.spin;
      n.scale.setScalar(Math.max(0.001, Math.min(1, k * 1.2)));
    });
  });

  if (!placed) return <group ref={root} visible={false} />;
  const all = [...placed.pieces, ...placed.edges];
  return (
    <group ref={root} key={stage} visible={false}>
      {all.map((p, i) => {
        return (
          <group key={i} position={p.pos} quaternion={p.quat}>
            <group
              ref={(el) => {
                nodes.current[i] = el;
              }}
            >
              <mesh geometry={GEO[p.piece.shape]} material={toon(p.piece.color)} scale={p.piece.size} rotation={p.piece.rot ?? [0, 0, 0]} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
