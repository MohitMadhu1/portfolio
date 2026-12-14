'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CV } from '@/content/cv';
import { PLANET_CIRCUMFERENCE } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import css from './outro.module.css';

const ID = CV.identity;
const PDF = ID.resumePdfPath;

/** The end of the lap: one giant orange Enter key that opens the web résumé. Enter on the keyboard presses it too. */
function EndKey() {
  const router = useRouter();
  const startFastTravel = usePortfolioStore((state) => state.startFastTravel);
  const [down, setDown] = useState(false);

  useEffect(() => {
    let t = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      const st = usePortfolioStore.getState();
      if (st.openBeatId || (st.cutscene && st.cutscene.release === null)) return;
      // a focused link or button already reacts to Enter by itself
      const el = document.activeElement;
      if (el instanceof HTMLAnchorElement || el instanceof HTMLButtonElement || el instanceof HTMLInputElement) return;
      e.preventDefault();
      setDown(true);
      t = window.setTimeout(() => {
        setDown(false);
        router.push('/resume');
      }, 160);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [router]);

  return (
    <div className={css.scrim} data-hud="true">
      <div className={css.wrap}>
        <p className={css.kicker}>One full lap done!</p>
        <Link className={`${css.key} ${down ? css.keyDown : ''}`} href="/resume">
          <span className={css.keyTop}>
            <span className={css.keyWord}>Résumé</span>
            <span className={css.keyEnter}>
              <span aria-hidden>⏎ </span>enter
            </span>
          </span>
        </Link>
        <p className={css.hint}>press Enter, or click it</p>
        <div className={css.small}>
          <button type="button" className="hud-pill" onClick={() => startFastTravel(0)}>
            Walk again
          </button>
          <a className="hud-pill" href={`mailto:${ID.email}`}>
            Say hi
          </a>
          <a className="hud-pill" href={ID.linkedin} target="_blank" rel="noreferrer">
            LinkedIn
          </a>
        </div>
      </div>
      <a href={PDF} className={css.plain} target="_blank" rel="noreferrer">
        or get the PDF copy
      </a>
    </div>
  );
}

/** Shown in the last couple of metres of the planet, once the whole lap is walked. */
export const outroActiveAt = (s: number) => s >= PLANET_CIRCUMFERENCE - 2.0;

export function OutroOverlay() {
  const active = usePortfolioStore((state) => outroActiveAt(state.s));
  return active ? <EndKey /> : null;
}
