'use client';

import { outroActiveAt } from '@/ui/OutroOverlay';
import { useEffect, useRef, useState } from 'react';
import { chapterForZone } from '@/content/story';
import { ZONES } from '@/content/zones';
import type { CardLink } from '@/content/cards';
import { ALL_BEATS, LANDMARK_BY_ID, nearestLandmark } from '@/experience/info/reveal';
import { NARRATION_DELAY, usePortfolioStore } from '@/experience/state/store';
import { GlyphText } from './kit/GlyphText';
import { HandCard } from './kit/HandCard';
import { Letter } from './Letter';

const LINE_MIN_SECONDS = 3;
/** Mohit's one-liners, said as you walk past their spot. */
const REMARKS = ALL_BEATS.filter((b) => b.beat.type === 'bubble' && b.beat.text?.[0]);

function Box({
  speaker,
  accent,
  kicker,
  boxKey,
  children,
  more,
  links = [],
  onClick,
}: {
  speaker: string;
  accent: string;
  kicker?: string | null;
  boxKey: string;
  children: React.ReactNode;
  more?: boolean;
  links?: CardLink[];
  onClick?: () => void;
}) {
  return (
    <div
      className={`dlg${onClick ? ' dlg--next' : ''}`}
      key={boxKey}
      style={{ ['--accent' as string]: accent }}
      aria-live="polite"
      data-hud
      onClick={onClick}
    >
      <HandCard className="dlg__tag" fill="var(--accent)" jitter={3}>
        <span className="dlg__speaker">{speaker}</span>
      </HandCard>
      {kicker ? <span className="dlg__kicker">{kicker}</span> : null}
      <HandCard className="dlg__card">
        <div className="dlg__body">
          {children}
          {links.length ? (
            <div className="dlg__links dlg__rest">
              {links.map((l) => (
                <a
                  key={l.href}
                  className="dlg__btn"
                  href={l.href}
                  target={l.href.startsWith('mailto:') ? undefined : '_blank'}
                  rel="noreferrer"
                >
                  {l.label} ↗
                </a>
              ))}
            </div>
          ) : null}
        </div>
      </HandCard>
      {more ? (
        <HandCard className="dlg__next" jitter={4}>
          <span className="hint-desk">
            <kbd className="letter__key">Space</kbd> next ›
          </span>
          <span className="hint-touch">Tap for next ›</span>
        </HandCard>
      ) : null}
    </div>
  );
}

/**
 * The game-style dialogue box, and the one place CV words are read:
 * - the opening narration (first zone only),
 * - a stop's letter, which opens on arrival and is paged by scrolling (see Letter),
 * - Mohit's "why" line on arriving in a zone, and his one-liners as you pass them (never blocking).
 */
export function StoryBox() {
  const introState = usePortfolioStore((st) => st.introState);
  const cs = usePortfolioStore((st) => (st.cutscene && st.cutscene.release === null ? st.cutscene : null));
  const releasing = usePortfolioStore((st) => !!st.cutscene && st.cutscene.release !== null);
  const travelling = usePortfolioStore((st) => Boolean(st.fastTravel?.active));
  const zoneIndex = usePortfolioStore((st) => st.zoneIndex);
  const nearId = usePortfolioStore((st) => nearestLandmark(st.s)?.id ?? null);
  const aimId = usePortfolioStore((st) => nearestLandmark(st.sTarget)?.id ?? null);
  const openId = usePortfolioStore((st) => st.openBeatId);
  const remarkId = usePortfolioStore((st) => REMARKS.find((b) => Math.abs(b.s - st.s) < 0.9)?.id ?? null);
  const openBeat = usePortfolioStore((st) => st.openBeat);
  const closeBeat = usePortfolioStore((st) => st.closeBeat);
  const found = usePortfolioStore((st) => st.foundBeats);
  const atEnd = usePortfolioStore((st) => outroActiveAt(st.s));

  // Mohit's lines wait their turn and each plays in full: none is cut off by the next or by a letter
  const [queue, setQueue] = useState<{ key: number; text: string; zone: number }[]>([]);
  // only lines about the zone you are in; ones you walked away from are dropped as the next is done
  const speech = queue.find((q) => q.zone === zoneIndex) ?? null;
  // time a line has already been on screen, so a letter hiding it pauses it instead of restarting it
  const shown = useRef(new Map<number, number>());
  const say = (text: string, zone: number) =>
    setQueue((q) => (q.length >= 3 ? q : [...q, { key: Date.now() + Math.random(), text, zone }]));
  const said = useRef<Set<string>>(new Set());
  const walking = introState === 'walking' && !cs && !releasing && !travelling;

  // a letter replaces whatever Mohit was saying: the line doesn't come back after the letter
  useEffect(() => {
    if (!openId) return;
    const id = window.setTimeout(() => setQueue([]), 0);
    return () => window.clearTimeout(id);
  }, [openId]);

  // walking away from an open card closes it
  useEffect(() => {
    if (openId && openId !== aimId) closeBeat();
  }, [openId, aimId, closeBeat]);

  // Mohit's "why" line, once per zone, a beat after the area title starts
  useEffect(() => {
    if (!walking) return;
    const key = `why:${zoneIndex}`;
    if (said.current.has(key)) return;
    const why = chapterForZone(ZONES[zoneIndex].id)?.why;
    if (!why) return;
    const id = window.setTimeout(() => {
      said.current.add(key);
      say(why, zoneIndex);
    }, 900);
    return () => window.clearTimeout(id);
  }, [walking, zoneIndex]);

  // his one-liners, once each, as you walk past them
  useEffect(() => {
    if (!walking || !remarkId || said.current.has(remarkId)) return;
    const b = ALL_BEATS.find((x) => x.id === remarkId);
    const text = b?.beat.text?.[0];
    if (!b || !text) return;
    // marked as said only once queued, so walking past it fast never loses the line
    const id = window.setTimeout(() => {
      said.current.add(remarkId);
      say(text, b.zoneIndex);
    }, 0);
    return () => window.clearTimeout(id);
  }, [walking, remarkId]);

  // a line's clock runs only while it is on screen; hidden by a letter, it plays again in full after
  const speaking = !!speech && walking && !openId;
  // eslint-disable-next-line react-hooks/refs -- read once per showing, to skip retyping a resumed line
  const resumed = !!speech && (shown.current.get(speech.key) ?? 0) > 600;
  useEffect(() => {
    if (!speech || !speaking) return;
    // long enough to read once, then out of the way
    const secs = Math.max(LINE_MIN_SECONDS, 1.2 + speech.text.length / 20);
    const key = speech.key;
    const zone = speech.zone;
    const start = performance.now();
    const seen = shown.current;
    const before = seen.get(key) ?? 0;
    const id = window.setTimeout(
      () => setQueue((q) => q.filter((x) => x.key !== key && x.zone >= zone)),
      Math.max(300, secs * 1000 - before),
    );
    return () => {
      window.clearTimeout(id);
      seen.set(key, before + performance.now() - start);
    };
  }, [speech, speaking]);

  if (introState !== 'walking' || releasing) return null;

  // ----- opening narration (first zone)
  if (cs) {
    const zone = ZONES[cs.zoneIndex];
    const lines = chapterForZone(zone.id)?.lines ?? [];
    const text = lines[cs.line] ?? '';
    const delay = cs.line === 0 ? NARRATION_DELAY : 0.1;
    const elapsed = cs.t - cs.lineStart;
    return (
      <Box
        boxKey={`n-${cs.zoneIndex}`}
        speaker="Mohit"
        accent={zone.palette.accent}
        kicker={`${cs.line + 1} / ${lines.length}`}
        more
        onClick={() => usePortfolioStore.getState().advanceCutscene()}
      >
        <p className="dlg__text">
          <GlyphText key={cs.line} text={text} delay={delay} instant={elapsed > 30} />
        </p>
      </Box>
    );
  }
  if (travelling) return null;

  // ----- an open stop: its letter
  const open = openId ? LANDMARK_BY_ID.get(openId) : undefined;
  if (open) {
    return (
      <>
        {/* cinema bars while a letter is read */}
        <div className="cine-bars" aria-hidden>
          <i />
          <i />
        </div>
        <Letter key={open.id} stop={open} />
      </>
    );
  }

  // ----- back at a stop already read: offer to read it again
  const near = nearId ? LANDMARK_BY_ID.get(nearId) : undefined;
  if (near && found.includes(near.id) && !speech) {
    return (
      <button
        type="button"
        className="look"
        key={near.id}
        data-hud
        style={{ ['--accent' as string]: near.cards[0].accent ?? ZONES[near.zoneIndex].palette.accent }}
        onClick={() => openBeat(near.id)}
      >
        <span className="look__label">Read again</span>
        <span className="look__kind">{near.label}</span>
      </button>
    );
  }

  // ----- Mohit speaking, while you keep walking (not over the end-of-lap screen)
  if (speech && !atEnd) {
    return (
      <Box boxKey={`s-${speech.key}`} speaker="Mohit" accent={ZONES[speech.zone].palette.accent}>
        <p className="dlg__text">
          <GlyphText text={speech.text} delay={0.1} instant={resumed} />
        </p>
      </Box>
    );
  }

  // first steps (how to walk) are taught by WalkCoach
  return null;
}
