'use client';

import { useEffect, useRef, useState } from 'react';
import { chapterForZone } from '@/content/story';
import { SECTIONS, sectionForZone, type SectionPlace } from '@/content/sections';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

const SHOW_MS = 3600;

/**
 * A cinematic chapter card when the walk enters a new part of the CV
 * ("Chapter 3 · Experience"), so a visitor always knows where they are in it.
 */
export function SectionBanner() {
  const zoneIndex = usePortfolioStore((st) => st.zoneIndex);
  const walking = usePortfolioStore(
    (st) => st.introState === 'walking' && !st.fastTravel?.active && !(st.cutscene && st.cutscene.release === null),
  );
  // a letter opening takes the stage: the banner steps away at once instead of sitting under it
  const reading = usePortfolioStore((st) => st.openBeatId !== null);
  const prev = useRef<number | null>(null);
  const [shown, setShown] = useState<{ key: number; place: SectionPlace } | null>(null);

  useEffect(() => {
    if (!walking) return;
    const now = sectionForZone(zoneIndex);
    const before = prev.current;
    prev.current = now.number;
    // the first chapter is introduced by the narration; afterwards, each new chapter once
    if (before === null || before === now.number) return;
    const id = window.setTimeout(() => setShown({ key: Date.now(), place: now }), 0);
    return () => window.clearTimeout(id);
  }, [walking, zoneIndex]);

  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(null), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [shown]);

  if (!shown) return null;
  const { section, number } = shown.place;
  const accent = ZONES[ZONES.findIndex((z) => z.id === section.zones[0])]?.palette.accent ?? '#FF5A1F';
  // streets that share one stop share one name, so each name is listed once
  const places = [...new Set(section.zones.map((id) => chapterForZone(id)?.place ?? id))];
  return (
    <div
      className={`section-banner${reading ? ' section-banner--away' : ''}`}
      key={shown.key}
      role="status"
      style={{ ['--accent' as string]: accent }}
    >
      <span className="section-banner__num">
        Chapter {number} of {SECTIONS.length}
      </span>
      <span className="section-banner__title">
        {[...section.title].map((ch, i) => (
          <span key={i} style={{ animationDelay: `${0.25 + i * 0.05}s` }}>
            {ch === ' ' ? '\u00a0' : ch /* a bare space collapses inside a flex row */}
          </span>
        ))}
      </span>
      <span className="section-banner__blurb">{section.blurb}</span>
      {places.length > 1 ? (
        <span className="section-banner__places">
          {places.map((p, i) => (
            <span key={p} style={{ animationDelay: `${0.8 + i * 0.12}s` }}>
              {p}
            </span>
          ))}
        </span>
      ) : null}
    </div>
  );
}
