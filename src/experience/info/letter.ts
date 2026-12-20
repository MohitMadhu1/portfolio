import type { Card } from '@/content/cards';
import { usePortfolioStore } from '@/experience/state/store';
import { LANDMARK_BY_ID } from './reveal';

let lastTurnMs = 0;
/** A page stays at least this long before a scroll may turn it, so a fast scroll never flicks past. */
const MIN_PAGE_MS = 900;
/** Fired when a scroll comes before the page's timer is up, so the countdown can wiggle. */
export const LETTER_NUDGE = 'letter-nudge';
/** Until when (ms) the open page holds; scrolling forward before that does nothing. */
let unlockAt = 0;

/** The page on screen holds for this long before a scroll may turn it forward. */
export function lockLetterPage(seconds: number) {
  unlockAt = performance.now() + seconds * 1000;
}
/** The letter takes this long to arrive; scrolling meanwhile is ignored. */
export const LETTER_SPAWN_MS = 900;

let lastWheelMs = 0;
/**
 * Note a wheel event; true when it starts a new gesture. The tail of the scroll that walked
 * you to a letter, or a long trackpad glide, is one gesture and turns nothing.
 */
export function freshWheel(): boolean {
  const now = performance.now();
  const fresh = now - lastWheelMs > 220;
  lastWheelMs = now;
  return fresh;
}

/** A wheel event while a letter is open: a fresh flick turns one page. */
export function letterWheel(e: { deltaX: number; deltaY: number }) {
  const fresh = freshWheel();
  const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
  if (fresh && Math.abs(d) > 4) turnLetterPage(d > 0 ? 1 : -1);
}

/** Call when a letter opens: its first page holds until the letter has arrived. */
export function markLetterOpened() {
  lastTurnMs = performance.now() + LETTER_SPAWN_MS;
}

/** How long a page plays before turning by itself: time to arrive plus time to read it. */
function pageWords(card: Card): number {
  const text = [card.title, card.text, card.stat?.caption, ...(card.points ?? [])].filter(Boolean).join(' ');
  return text.split(/\s+/).length + (card.chips?.length ?? 0) * 0.6;
}

export function pageSeconds(card: Card): number {
  return Math.max(4.5, Math.min(13, 2.2 + pageWords(card) * 0.26));
}

/** How long a page holds before a scroll can turn it: long enough to land and be skimmed. */
export function readSeconds(card: Card): number {
  return Math.max(1.4, Math.min(2.6, 1.0 + pageWords(card) * 0.04));
}

/**
 * Turn the open letter one page. Past the last page the letter closes and you walk on;
 * back past the first you step back out of it. A page must have been up a moment
 * before a scroll turns it (buttons and the page timer pass `force`). Returns false when no letter is open.
 */
export function turnLetterPage(dir: 1 | -1, { force = false } = {}): boolean {
  const st = usePortfolioStore.getState();
  const stop = st.openBeatId ? LANDMARK_BY_ID.get(st.openBeatId) : undefined;
  if (!stop) return false;
  const now = performance.now();
  if (!force) {
    // forward waits for the page's reading timer; back only for a short beat
    if (dir > 0 && now < unlockAt) {
      window.dispatchEvent(new Event(LETTER_NUDGE));
      return true;
    }
    if (now - lastTurnMs < MIN_PAGE_MS) return true;
  }
  lastTurnMs = now;
  unlockAt = Infinity; // the next page sets its own timer as it appears
  const next = st.letterPage + dir;
  if (next >= stop.cards.length) {
    st.finishBeat(stop.id);
    st.closeBeat();
    st.setLeftStop({ id: stop.id, s: stop.s, reach: stop.reach, dir: 1 });
    // just past it: the walk pulls away by itself from here, ramping up its pace (no lurch)
    st.setSTarget(stop.s + 0.02);
  } else if (next < 0) {
    st.closeBeat();
    st.setLeftStop({ id: stop.id, s: stop.s, reach: stop.reach, dir: -1 });
    st.setSTarget(stop.s - stop.reach - 1.2);
  } else {
    st.setLetterPage(next);
  }
  st.markInteracted();
  return true;
}

