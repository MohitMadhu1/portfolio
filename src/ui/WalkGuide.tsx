'use client';

import { useEffect, useId, useState } from 'react';
import { usePortfolioStore } from '@/experience/state/store';
import { HandCard } from '@/ui/kit/HandCard';
import css from './walkGuide.module.css';

const INK = '#17161c';

/** A mouse whose wheel keeps rolling down. */
function MouseIcon({ size = 1 }: { size?: number }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 26 40" width={26 * size} height={40 * size} aria-hidden className={css.icon}>
      <defs>
        <clipPath id={clip}>
          <rect x={10} y={7} width={6} height={11} rx={3} />
        </clipPath>
      </defs>
      <rect x={2} y={2} width={22} height={36} rx={11} fill="#fffdf8" stroke={INK} strokeWidth={2.6} />
      <line x1={2} y1={17} x2={24} y2={17} stroke={INK} strokeWidth={1.4} opacity={0.35} />
      <line x1={13} y1={2} x2={13} y2={17} stroke={INK} strokeWidth={2} />
      <rect x={10} y={7} width={6} height={11} rx={3} fill="#ff8a4c" />
      <g clipPath={`url(#${clip})`}>
        <g className={css.wheel}>
          {[-6, 0, 6, 12, 18].map((y) => (
            <line key={y} x1={10} x2={16} y1={7 + y} y2={7 + y} stroke={INK} strokeWidth={1.6} />
          ))}
        </g>
      </g>
      <rect x={10} y={7} width={6} height={11} rx={3} fill="none" stroke={INK} strokeWidth={1.8} />
    </svg>
  );
}

function Chevrons() {
  return (
    <svg viewBox="0 0 14 22" width={14} height={22} aria-hidden className={css.icon}>
      <path className={css.chev} d="M2 3 L7 8 L12 3" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      <path className={`${css.chev} ${css.chev2}`} d="M2 12 L7 17 L12 12" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Arrow({ up = false, size = 14 }: { up?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 14 14" width={size} height={size} aria-hidden style={up ? { transform: 'rotate(180deg)' } : undefined}>
      <path d="M7 2 L7 11 M3 7.5 L7 11.5 L11 7.5" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** ↑ over ↓, with the ↓ key pressing in time with the mouse wheel. */
function Keys({ small = false }: { small?: boolean }) {
  const k = small ? `${css.key} ${css.keySm}` : css.key;
  return (
    <span className={css.keys} aria-hidden>
      <span className={k}>
        <Arrow up size={small ? 10 : 14} />
      </span>
      <span className={`${k} ${css.press}`}>
        <Arrow size={small ? 10 : 14} />
      </span>
    </span>
  );
}

/** Two little cards under Start: how to walk, before you begin. */
export function TitleTiles() {
  return (
    <div className={css.tiles}>
      <HandCard jitter={2.4}>
        <div className={css.tile}>
          <MouseIcon size={0.85} />
          <span className={css.tileLabel}>
            Scroll
            <small>to walk</small>
          </span>
        </div>
      </HandCard>
      <HandCard jitter={2.4}>
        <div className={css.tile}>
          <Keys small />
          <span className={css.tileLabel}>
            Arrow keys
            <small>↓ forward · ↑ back</small>
          </span>
        </div>
      </HandCard>
    </div>
  );
}

/** Steps walked before the card says "that's it" and leaves. */
const MOVED = 1.2;

/**
 * The first time you need to walk (after the opening speech): a card showing the
 * mouse wheel and the ↓ key. Once you've taken a few steps it says so and leaves for good.
 */
export function WalkCoach() {
  const free = usePortfolioStore((st) => st.introState === 'walking' && !st.cutscene && !st.openBeatId);
  const s = usePortfolioStore((st) => st.s);
  const [start, setStart] = useState<number | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!free || start !== null) return;
    const t = window.setTimeout(() => setStart(usePortfolioStore.getState().s), 700);
    return () => window.clearTimeout(t);
  }, [free, start]);

  const moved = start !== null && Math.abs(s - start) > MOVED;
  useEffect(() => {
    if (!moved) return;
    const t = window.setTimeout(() => setGone(true), 2600);
    return () => window.clearTimeout(t);
  }, [moved]);

  if (start === null || gone || !free) return null;
  return (
    <div className={css.coach} data-hud aria-live="polite">
      <HandCard jitter={2.2}>
        {moved ? (
          <div className={`${css.row} ${css.swap}`} key="done">
            <svg viewBox="0 0 30 30" width={30} height={30} aria-hidden className={css.icon}>
              <circle cx={15} cy={15} r={13} fill="#7bc96f" stroke={INK} strokeWidth={2.6} />
              <path d="M8.5 15.5 L13 20 L21.5 10.5" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <p className={css.text}>
              That&apos;s it!
              <small>A letter opens at each stop</small>
            </p>
          </div>
        ) : (
          <div className={css.row} key="how">
            <span className={css.desk}>
              <MouseIcon size={1.15} />
              <Chevrons />
              <span className={css.or}>or</span>
              <Keys />
            </span>
            <p className={css.text}>
              <span className={css.desk}>Scroll, or hold ↓, to walk</span>
              <span className={css.touch}>Swipe up to walk</span>
              <small>A letter opens at each stop</small>
            </p>
          </div>
        )}
      </HandCard>
    </div>
  );
}
