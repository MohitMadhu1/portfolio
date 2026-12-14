'use client';

import Link from 'next/link';
import { PLANET_CIRCUMFERENCE, ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { Socials } from './Socials';

// a circle through (42,36), (160,10) and (278,36): half-chord 118, rise 26
const ARC_R = (118 * 118 + 26 * 26) / (2 * 26);
const ARC_CY = 10 + ARC_R;
const ARC_HALF = Math.asin(118 / ARC_R);
const ARC_FROM = Math.PI / 2 + ARC_HALF;
const ARC_TO = Math.PI / 2 - ARC_HALF;

export function Hud() {
  const s = usePortfolioStore((state) => state.s);
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const introState = usePortfolioStore((state) => state.introState);
  const soundOn = usePortfolioStore((state) => state.soundOn);
  const setSoundOn = usePortfolioStore((state) => state.setSoundOn);
  const startFastTravel = usePortfolioStore((state) => state.startFastTravel);
  const jumpToZone = usePortfolioStore((state) => state.jumpToZone);

  const currentZone = ZONES[zoneIndex] ?? ZONES[0];
  const progress = Math.max(0, Math.min(1, s / PLANET_CIRCUMFERENCE));

  // The bottom rail: a shallow arc from (42,36) up to (160,10) and down to (278,36), and the
  // zone dots and the walker are placed on that same circle, so they always sit on the line.
  const arcPoint = (t: number) => {
    const angle = ARC_FROM + (ARC_TO - ARC_FROM) * t;
    return { x: 160 + Math.cos(angle) * ARC_R, y: ARC_CY - Math.sin(angle) * ARC_R };
  };
  const charPt = arcPoint(progress);

  return (
    <>
      <div className="hud-bar" data-hud="true">
        <div className="hud-group">
          <button
            type="button"
            className="hud-pill hud-mm"
            aria-label="Fast travel to start"
            onClick={() => startFastTravel(0)}
          >
            MM
          </button>
        </div>
        <div className="hud-group">
          <button
            type="button"
            className="hud-pill"
            aria-pressed={soundOn}
            onClick={() => setSoundOn(!soundOn)}
          >
            {soundOn ? 'Sound on' : 'Sound off'}
          </button>
          <Link className="hud-pill" href="/resume">
            Résumé
          </Link>
          <Socials />
        </div>
      </div>

      {introState === 'walking' ? (
        <div className="hud-rail" data-hud="true">
          <span className="hud-zone-label">
            <span
              className="zone-swatch"
              style={{ background: currentZone.palette.accent }}
              aria-hidden="true"
            />
            {currentZone.title}
          </span>
          <svg viewBox="0 0 320 46" className="hud-arc-svg" aria-label="Planet walk progress">
            <path
              d={`M 42 36 A ${ARC_R} ${ARC_R} 0 0 1 278 36`}
              fill="none"
              stroke="#17161C"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {ZONES.map((z) => {
              const zt = z.startS / PLANET_CIRCUMFERENCE;
              const pt = arcPoint(zt);
              const active = z.index === zoneIndex;
              return (
                <circle
                  key={z.id}
                  cx={pt.x}
                  cy={pt.y}
                  r={active ? 4.5 : 3.2}
                  fill={active ? z.palette.accent : '#F4F1E8'}
                  stroke="#17161C"
                  strokeWidth="1.8"
                  className="hud-arc-dot"
                  onClick={() => jumpToZone(z.index)}
                >
                  <title>{z.title}</title>
                </circle>
              );
            })}
            <circle
              cx={charPt.x}
              cy={charPt.y}
              r="6"
              fill={currentZone.palette.accent}
              stroke="#17161C"
              strokeWidth="2.4"
            />
          </svg>
        </div>
      ) : null}
    </>
  );
}
