'use client';

import { useProgress } from '@react-three/drei';
import { useEffect, useState } from 'react';
import { usePortfolioStore } from '@/experience/state/store';
import { Sparkles, TownPlanet } from '@/ui/loader/TownPlanet';

/** The whole climb never runs faster than this, so the little town has time to build. */
const MIN_CLIMB_MS = 1400;
/** Hold on "Ready" with every house up before fading out. */
const READY_HOLD_MS = 450;
const FADE_MS = 450;
/** Give up waiting on the loader after this and show the title anyway. */
const GIVE_UP_MS = 12000;

export function Loader() {
  const introState = usePortfolioStore((state) => state.introState);
  const setIntroState = usePortfolioStore((state) => state.setIntroState);
  const [pct, setPct] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (introState !== 'loading') return;
    const t0 = performance.now();
    let last = t0;
    let shown = 0;
    let doneSince = 0;
    let readySince = 0;
    let raf = 0;
    let exit = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // real progress of the 3D assets (three's default loading manager)
      const { progress, active, total } = useProgress.getState();
      const loaded = (!active && total > 0 && progress >= 100) || (total === 0 && now - t0 > 2500);
      doneSince = loaded ? doneSince || now : 0;
      const finished = (doneSince > 0 && now - doneSince > 250) || now - t0 > GIVE_UP_MS;

      // ease toward the real number (held at 95 until the load has really settled), never faster than MIN_CLIMB_MS
      const target = finished ? 100 : Math.min(95, progress);
      const cap = ((now - t0) / MIN_CLIMB_MS) * 100;
      if (target > shown) shown = Math.min(cap, target, shown + (target - shown) * Math.min(1, dt * 5) + dt * 12);
      setPct(Math.floor(shown + 0.001));

      if (finished && shown >= 99.9) {
        readySince = readySince || now;
        if (now - readySince > READY_HOLD_MS) {
          setLeaving(true);
          exit = window.setTimeout(() => setIntroState('title'), FADE_MS);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(exit);
    };
  }, [introState, setIntroState]);

  if (introState !== 'loading') return null;

  return (
    <div className={`loader-overlay${leaving ? ' loader-overlay--out' : ''}`} role="status">
      <span className="sr-only">Loading the portfolio</span>
      <Sparkles />
      <div className="loader-stack" aria-hidden>
        <TownPlanet pct={pct} className="loader-planet" />
        <div className="loader-plate">
          {pct < 100 ? 'Building the town' : 'Ready'}
          <span className="loader-pct">{pct}%</span>
        </div>
      </div>
    </div>
  );
}
