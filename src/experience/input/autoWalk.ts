import { LANDMARKS, LANDMARK_BY_ID } from '@/experience/info/reveal';
import { markLetterOpened, turnLetterPage } from '@/experience/info/letter';
import { usePortfolioStore } from '@/experience/state/store';

/**
 * The walk runs itself: Mohit walks from stop to stop, each letter opens and pages itself,
 * then he walks on. Space (or the Continue button on phones) only ever skips ahead.
 */

/** Walking pace (m/s) next to a stop; the street's stride stretches it in the gaps between. */
export const AUTO_SPEED = 1.45;
/**
 * The walk's pace: cruise is the speed between stops (m/s), brake how hard it slows into a stop
 * and pulls away from one (m/s^2). Tuned by eye with a slider, 2026-12-20.
 */
export const WALK = { cruise: 4.3, brake: 2.5 };

/** How much faster a skip carries you on to the next stop. */
export const HURRY = 3.5;

let hurry = false;
export const isHurrying = () => hurry;
export const stopHurry = () => {
  hurry = false;
};

/** Space / Continue: whatever comes next, now (next line, next page, or on to the next stop). */
/** Space can't be spammed through the CV: presses closer together than this are ignored (ms). */
export const CONTINUE_COOLDOWN = 650;
let lastContinue = -Infinity;
/** A letter's page, or a line of Mohit's narration, stays up at least this long before Space or
 * Next moves on (ms), so a run of quick presses can't flick through anything unread. */
export const PAGE_HOLD = 3000;
let pageShownAt = -Infinity;
usePortfolioStore.subscribe((st, prev) => {
  const c = st.cutscene;
  const p = prev.cutscene;
  const newLine = !!c && c.release === null && (!p || p.line !== c.line || p.zoneIndex !== c.zoneIndex);
  if (st.openBeatId !== prev.openBeatId || st.letterPage !== prev.letterPage || newLine) pageShownAt = performance.now();
});

export function continueOn(): boolean {
  const st = usePortfolioStore.getState();
  if (st.introState !== 'walking' || st.fastTravel?.active) return false;
  st.markInteracted();
  const now = performance.now();
  if (now - lastContinue < CONTINUE_COOLDOWN) return true;
  // a page still inside its hold just ignores the press (without restarting the cooldown)
  const narrating = !!st.cutscene && st.cutscene.release === null;
  if ((st.openBeatId || narrating) && now - pageShownAt < PAGE_HOLD) return true;
  lastContinue = now;
  if (st.cutscene && st.cutscene.release === null) {
    if (st.cutscene.t > 0.4) st.advanceCutscene();
    return true;
  }
  if (st.openBeatId) {
    turnLetterPage(1, { force: true });
    return true;
  }
  hurry = true;
  return true;
}

/** ← / Backspace: the previous narration line or page, or back to the letter before (opened again from its start). */
export function goBack(): boolean {
  const st = usePortfolioStore.getState();
  if (st.introState !== 'walking' || st.fastTravel?.active) return false;
  if (st.cutscene && st.cutscene.release === null) return st.backCutscene();
  st.markInteracted();
  if (st.openBeatId && st.letterPage > 0) {
    turnLetterPage(-1, { force: true });
    return true;
  }
  // standing in a letter: the stop before it; walking: the stop just left
  const open = st.openBeatId ? LANDMARK_BY_ID.get(st.openBeatId) : undefined;
  const from = open ? open.s - 0.05 : st.s + 0.05;
  let prev: (typeof LANDMARKS)[number] | undefined;
  for (const l of LANDMARKS) if (l.s < from) prev = l;
  if (!prev) return false;
  hurry = false;
  if (open) st.closeBeat();
  st.setLeftStop(null);
  st.openBeat(prev.id);
  markLetterOpened();
  st.setSTarget(prev.s);
  return true;
}
