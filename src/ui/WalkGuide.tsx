'use client';

import { useEffect, useState } from 'react';
import { usePortfolioStore } from '@/experience/state/store';
import { HandCard } from '@/ui/kit/HandCard';
import css from './walkGuide.module.css';

const INK = '#17161c';

/** A key cap, pressing in a slow beat. */
function Key({ children, wide = false, pressing = false }: { children: React.ReactNode; wide?: boolean; pressing?: boolean }) {
  return (
    <span
      className={`${css.key}${pressing ? ` ${css.press}` : ''}`}
      style={wide ? { width: 70, fontWeight: 800, fontSize: 12, fontFamily: 'var(--font-figtree), sans-serif' } : undefined}
      aria-hidden
    >
      {children}
    </span>
  );
}

function LeftArrow() {
  return (
    <svg viewBox="0 0 14 14" width={14} height={14} aria-hidden>
      <path d="M11.5 7 L2.5 7 M6.5 3 L2.5 7 L6.5 11" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Two little cards under Start: the walk runs itself; Space skips, ← goes back. */
export function TitleTiles() {
  return (
    <div className={css.tiles}>
      <HandCard jitter={2.4}>
        <div className={css.tile}>
          <Key wide pressing>
            Space
          </Key>
          <span className={css.tileLabel}>
            Skip ahead
            <small>he walks by himself</small>
          </span>
        </div>
      </HandCard>
      <HandCard jitter={2.4}>
        <div className={css.tile}>
          <Key>
            <LeftArrow />
          </Key>
          <span className={css.tileLabel}>
            Go back
            <small>to the last letter</small>
          </span>
        </div>
      </HandCard>
    </div>
  );
}

/** Past the first letter (Hello Street): the first real stretch of walking. */
const AFTER_FIRST_LETTER_S = 9;

/**
 * The first stretch Mohit walks by himself (after the Hello Street letter): a card saying the
 * walk runs itself and how to skip ahead. It leaves when the next letter opens.
 */
export function WalkCoach() {
  const free = usePortfolioStore(
    (st) => st.introState === 'walking' && !st.cutscene && !st.openBeatId && st.s > AFTER_FIRST_LETTER_S,
  );
  const [phase, setPhase] = useState<'wait' | 'show' | 'gone'>('wait');

  useEffect(() => {
    if (phase === 'wait' && free) {
      const t = window.setTimeout(() => setPhase('show'), 200);
      return () => window.clearTimeout(t);
    }
    if (phase === 'show' && !free) {
      const t = window.setTimeout(() => setPhase('gone'), 0);
      return () => window.clearTimeout(t);
    }
  }, [free, phase]);

  if (phase !== 'show' || !free) return null;
  return (
    <div className={css.coach} data-hud aria-live="polite">
      <HandCard jitter={2.2}>
        <div className={css.row}>
          <span className={css.desk}>
            <Key wide pressing>
              Space
            </Key>
          </span>
          <p className={css.text}>
            Mohit walks on his own
            <small>
              <span className={css.desk}>Space skips ahead · ← goes back</span>
              <span className={css.touch}>Tap Skip ahead to hurry</span>
            </small>
          </p>
        </div>
      </HandCard>
    </div>
  );
}
