'use client';

import type { ReactNode } from 'react';
import css from './town.module.css';

const INK = '#17161c';

/** A circle with a slight hand-drawn wobble, as an SVG path. */
function wobbly(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const rr = r * (1 + 0.011 * Math.sin(3 * a + 0.6) + 0.007 * Math.sin(7 * a + 2.1));
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join(' L')}Z`;
}

const WALLS = ['#fbf4e4', '#f3dcc8', '#dbe8d4', '#efe1c4'];
const ROOFS = ['#d9603b', '#c9503a', '#e9893a'];
const GLASS = '#8fd0ee';

function House({ w, h, wall, roof, flat }: { w: number; h: number; wall: string; roof: string; flat?: boolean }) {
  return (
    <g strokeLinejoin="round">
      <rect x={-w / 2} y={-h} width={w} height={h + 4} rx={1.5} fill={wall} stroke={INK} strokeWidth={2.6} />
      {flat ? (
        <rect x={-w / 2 - 2} y={-h - 4} width={w + 4} height={5} rx={1} fill={roof} stroke={INK} strokeWidth={2.4} />
      ) : (
        <polygon points={`${-w / 2 - 4},${-h + 1} 0,${-h - 10} ${w / 2 + 4},${-h + 1}`} fill={roof} stroke={INK} strokeWidth={2.6} />
      )}
      <rect x={-w / 2 + 4} y={-h + 6} width={6} height={6} rx={1} fill={GLASS} stroke={INK} strokeWidth={1.6} />
      {w > 22 ? <rect x={w / 2 - 10} y={-h + 6} width={6} height={6} rx={1} fill={GLASS} stroke={INK} strokeWidth={1.6} /> : null}
      {h > 28 ? <rect x={-w / 2 + 4} y={-h + 17} width={6} height={6} rx={1} fill={GLASS} stroke={INK} strokeWidth={1.6} /> : null}
    </g>
  );
}

function Tree({ pine = false }: { pine?: boolean }) {
  return pine ? (
    <g strokeLinejoin="round">
      <rect x={-2} y={-8} width={4} height={11} fill="#8a5a3b" stroke={INK} strokeWidth={2} />
      <polygon points="-10,-7 0,-30 10,-7" fill="#4fae5a" stroke={INK} strokeWidth={2.6} />
    </g>
  ) : (
    <g>
      <rect x={-2} y={-10} width={4} height={13} fill="#8a5a3b" stroke={INK} strokeWidth={2} />
      <circle cy={-19} r={10} fill="#6bbf59" stroke={INK} strokeWidth={2.6} />
      <path d="M-5,-23 a6,6 0 0 1 6,-4" fill="none" stroke="#b6e39a" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

function Lamp() {
  return (
    <g>
      <line x1={0} y1={3} x2={0} y2={-22} stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      <circle cy={-26} r={4.5} fill="#ffd25a" stroke={INK} strokeWidth={2.2} />
    </g>
  );
}

// A crowded little town, buildings shoulder to shoulder and trees in the gaps, like the real planet.
const KINDS = 'htHfthlHpfhtHhpftHlhtf';
const PIECES: { a: number; el: ReactNode }[] = [...KINDS].map((k, i) => {
  const wall = WALLS[(i * 3) % WALLS.length];
  const roof = ROOFS[(i * 2) % ROOFS.length];
  const el =
    k === 't' ? <Tree /> :
    k === 'p' ? <Tree pine /> :
    k === 'l' ? <Lamp /> :
    k === 'H' ? <House w={21} h={34} wall={wall} roof={roof} /> :
    k === 'f' ? <House w={26} h={25} wall={wall} roof={roof} flat /> :
    <House w={25} h={19} wall={wall} roof={roof} />;
  return { a: (i / KINDS.length) * 360 + (i % 2 ? 2 : -2), el };
});

const R = 128;
const PLANET = wobbly(200, 200, R);

/** The tiny town planet. Each building pops up once `pct` passes its share of the load. */
export function TownPlanet({ pct, className }: { pct: number; className?: string }) {
  return (
    <svg viewBox="0 0 400 400" className={className} aria-hidden>
      <defs>
        <clipPath id="town-planet">
          <path d={PLANET} />
        </clipPath>
      </defs>
      <path d={PLANET} fill="#5e6e7a" transform="translate(8 9)" />
      <g className={css.spin}>
        <path d={PLANET} fill="#e0cba0" />
        <g clipPath="url(#town-planet)">
          <circle cx={186} cy={186} r={R} fill="#f2e4c4" />
          <ellipse cx={150} cy={232} rx={36} ry={20} fill="#a8d88a" />
          <ellipse cx={250} cy={148} rx={27} ry={15} fill="#a8d88a" />
          <ellipse cx={232} cy={266} rx={18} ry={10} fill="#a8d88a" />
        </g>
        <path d={PLANET} fill="none" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" className={css.outline} pathLength={1} />
        {PIECES.map((p, i) => (
          <g key={i} transform={`rotate(${p.a} 200 200) translate(200 ${200 - R + 3})`}>
            <g className={`${css.piece} ${pct >= ((i + 1) / PIECES.length) * 96 ? '' : css.off}`}>{p.el}</g>
          </g>
        ))}
      </g>
    </svg>
  );
}

const SPARKLE = 'M0,-9 C1,-2 2,-1 9,0 C2,1 1,2 0,9 C-1,2 -2,1 -9,0 C-2,-1 -1,-2 0,-9Z';
const SPARKLES = [
  [12, 18, 1.5, 0],
  [86, 14, 1.2, 0.7],
  [78, 74, 1.4, 1.3],
  [18, 72, 1.0, 0.4],
  [93, 46, 0.9, 1.9],
  [5, 42, 1.0, 1.1],
  [36, 7, 0.8, 2.2],
  [62, 90, 0.8, 0.2],
];
// fine star dust, like the dots in the title sky (fixed positions, so server and client agree)
const DUST = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1;
  // rounded, so the server's HTML and the browser's style strings match exactly
  const q = (v: number) => Math.round(v * 10) / 10;
  return [q(r(1) * 100), q(r(2) * 100), q(1.5 + r(3) * 1.6), q(r(4) * 3)];
});

/** The title sky's stars: fine dust plus a few chunky four-point sparkles. */
export function Sparkles() {
  return (
    <div className={css.sky} aria-hidden>
      {DUST.map(([x, y, s, d], i) => (
        <i key={i} className={css.dust} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }} />
      ))}
      {SPARKLES.map(([x, y, s, d], i) => (
        <svg
          key={i}
          className={css.sparkle}
          viewBox="-10 -10 20 20"
          style={{ left: `${x}%`, top: `${y}%`, width: 18 * s, height: 18 * s, animationDelay: `${d}s` }}
        >
          <path d={SPARKLE} fill="#fffdf8" />
        </svg>
      ))}
    </div>
  );
}
