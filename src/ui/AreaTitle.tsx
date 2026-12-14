'use client';

import { useEffect, useRef, useState } from 'react';
import { chapterForZone } from '@/content/story';
import { sectionForZone } from '@/content/sections';
import { ZONES } from '@/content/zones';
import { synthAudio } from '@/experience/audio/synth';
import { LANDMARKS, LANDMARKS_BY_ZONE } from '@/experience/info/reveal';

const ALL_IDS = LANDMARKS.map((l) => l.id);
import { usePortfolioStore } from '@/experience/state/store';

type Title = { key: number; zoneIndex: number; eyebrow: string; tilts: number[] };

const LETTER_IN = 1.5;
const HOLD = 4;
const OUT = 0.35;

/**
 * Area title, as in a game: big blocky letters bottom-left, each slightly tilted, scaling in
 * left to right in stepped frames, held, then gone. Plays when a zone's intro narration ends,
 * or straight away when you walk back into a zone you have seen.
 */
export function AreaTitle() {
  const zoneIndex = usePortfolioStore((st) => st.zoneIndex);
  const introState = usePortfolioStore((st) => st.introState);
  const soundOn = usePortfolioStore((st) => st.soundOn);
  const travelling = usePortfolioStore((st) => Boolean(st.fastTravel?.active));
  const narrating = usePortfolioStore((st) => st.cutscene !== null && st.cutscene.release === null);
  const seenCount = usePortfolioStore((st) => st.seenZones.length);
  const reading = usePortfolioStore((st) => st.openBeatId !== null);
  const pending = usePortfolioStore((st) => !st.seenZones.includes(st.zoneIndex));
  const firstShown = useRef<Set<number>>(new Set());
  const prev = useRef<number | null>(null);
  const [title, setTitle] = useState<Title | null>(null);

  useEffect(() => {
    if (introState !== 'walking' || travelling || narrating || pending) return;
    if (prev.current === zoneIndex) return;
    prev.current = zoneIndex;
    firstShown.current.add(zoneIndex);
    const sec = sectionForZone(zoneIndex);
    const place = chapterForZone(ZONES[zoneIndex].id)?.place ?? ZONES[zoneIndex].title;
    const next: Title = {
      key: Date.now(),
      zoneIndex,
      // which part of the CV this is, e.g. "Experience · 2 of 4"
      eyebrow: `${sec.section.title}${sec.parts > 1 ? ` · ${sec.part} of ${sec.parts}` : ''}`,
      tilts: [...place].map(() => (Math.random() * 2 - 1) * 4.3),
    };
    // not cancelled on re-run: React's dev double-invoke would otherwise swallow it
    window.setTimeout(() => setTitle(next), 0);
    if (soundOn) synthAudio.playZoneStinger();
  }, [zoneIndex, introState, travelling, narrating, pending, seenCount, soundOn]);

  useEffect(() => {
    if (!title) return;
    const id = window.setTimeout(() => setTitle(null), (LETTER_IN + HOLD + OUT) * 1000);
    return () => window.clearTimeout(id);
  }, [title]);

  if (narrating) return null;
  // a letter is being read, or a new chapter's banner is announcing this zone: the big title
  // would talk over them, so only the header shows
  const bannered = zoneIndex > 0 && sectionForZone(zoneIndex).part === 1;
  if (!title || reading || bannered) {
    return introState === 'walking' && !travelling && !pending ? <ZoneHeader zoneIndex={zoneIndex} /> : null;
  }
  const zone = ZONES[title.zoneIndex];
  const place = chapterForZone(zone.id)?.place ?? zone.title;
  const letters = [...place];
  // one no-wrap group per word, so a narrow screen breaks between words, never inside one
  const words: { word: string; at: number }[] = [];
  let at = 0;
  for (const word of place.split(' ')) {
    words.push({ word, at });
    at += [...word].length + 1;
  }
  return (
    <div
      className="area-title"
      key={title.key}
      role="status"
      aria-label={`${title.eyebrow}: ${place}`}
      style={{ ['--accent' as string]: zone.palette.accent, ['--life' as string]: `${LETTER_IN + HOLD + OUT}s` }}
    >
      <div className="area-title__eyebrow" aria-hidden>
        {title.eyebrow}
      </div>
      <div className="area-title__word" aria-hidden>
        {words.map(({ word, at }, w) => (
          <span key={w} className="area-title__w">
            {w > 0 ? <span className="area-title__space" /> : null}
            {[...word].map((ch, j) => {
              const i = at + j;
              return (
                <span
                  key={i}
                  className="area-title__l"
                  style={{
                    ['--tilt' as string]: `${title.tilts[i].toFixed(2)}deg`,
                    animationDelay: `${((i / Math.max(1, letters.length - 1)) * (LETTER_IN - 0.3)).toFixed(3)}s`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The zone's name card, docked top-left once the big title has gone: the only place the
 * place, role and dates are written, plus how many of the zone's markers you have opened.
 */
/** The CV section above the place name: "3 · Experience · 2/4". */
function ZoneSection({ zoneIndex }: { zoneIndex: number }) {
  const { section, number, part, parts } = sectionForZone(zoneIndex);
  return (
    <span className="zone-head__section">
      {number} · {section.title}
      {parts > 1 ? <em> · {part}/{parts}</em> : null}
    </span>
  );
}

function ZoneHeader({ zoneIndex }: { zoneIndex: number }) {
  const zone = ZONES[zoneIndex];
  const chapter = chapterForZone(zone.id);
  // progress over the whole walk (one letter per street): a dot per letter, this street's ringed
  const here = new Set(LANDMARKS_BY_ZONE[zoneIndex].map((l) => l.id));
  // one character per letter, so the selector returns a stable string
  const mask = usePortfolioStore((st) => ALL_IDS.map((id) => (st.foundBeats.includes(id) ? '1' : '0')).join(''));
  const found = [...mask].filter((c) => c === '1').length;
  const reading = usePortfolioStore((st) => st.openBeatId !== null);
  const place = chapter?.place ?? zone.title;
  const all = found === ALL_IDS.length;
  return (
    <div
      className={`zone-head${all ? ' zone-head--done' : ''}${reading ? ' zone-head--reading' : ''}`}
      key={zoneIndex}
      data-hud
      style={{ ['--accent' as string]: zone.palette.accent }}
    >
      <ZoneSection zoneIndex={zoneIndex} />
      {chapter?.url ? (
        <a className="zone-head__place" href={chapter.url} target="_blank" rel="noreferrer" title={`${place} on LinkedIn`}>
          {place} <span aria-hidden>↗</span>
        </a>
      ) : (
        <span className="zone-head__place">{place}</span>
      )}
      {chapter?.sub ? <span className="zone-head__sub">{chapter.sub}</span> : null}
      <span className="zone-head__found" aria-label={`${found} of ${ALL_IDS.length} letters read`}>
        <span className="zone-head__dots" aria-hidden>
          {ALL_IDS.map((id, i) => (
            <span
              key={id}
              className={`zone-head__dot${mask[i] === '1' ? ' is-found' : ''}${here.has(id) ? ' is-open' : ''}`}
            />
          ))}
        </span>
        {all ? 'All read ✓' : `${found} of ${ALL_IDS.length} read`}
      </span>
    </div>
  );
}
