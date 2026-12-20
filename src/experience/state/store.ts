import { create } from 'zustand';
import { PLANET_CIRCUMFERENCE, ZONES, zoneAtS } from '@/content/zones';
import { clampS } from '@/experience/input/progressPhysics';
import { chapterForZone } from '@/content/story';
import { STOPS } from '@/content/cards';

/** Pages in each stop's letter, so walking back can open one at its end. */
const LANDMARK_PAGES = new Map(Object.values(STOPS).flat().map((st) => [st.id, st.cards.length]));

export type IntroState = 'loading' | 'title' | 'diving' | 'walking' | 'outro';
export type QualityTier = 'high' | 'medium' | 'low';

export type FastTravelState = {
  active: boolean;
  fromS: number;
  toS: number;
  elapsed: number;
  duration: number;
};

/**
 * Zone intro: the camera blends to a framing of the boy, he narrates line by line
 * (the visitor advances), then control returns at once while the camera blends back.
 */
export type CutsceneState = {
  zoneIndex: number;
  /** seconds since start */
  t: number;
  /** narration line index */
  line: number;
  /** t at which the current line started revealing (moved back to "finish" it instantly) */
  lineStart: number;
  /** t at which the visitor finished the last line; the camera blends back from here */
  release: number | null;
};

/** Delay before the first glyph and the reveal speed, shared with the dialogue box. */
export const NARRATION_DELAY = 0.45;
export const NARRATION_CPS = 35;
/** Seconds a finished narration line stays before the next one (if nobody clicks). */
export const NARRATION_HOLD = 4.5;
export const CUT_BLEND_IN = 2.2;
export const CUT_BLEND_OUT = 2.4;

export type StoreState = {
  /** Zone intro cutscene in progress (camera, letterbox and narration), or null. */
  cutscene: CutsceneState | null;
  /** Zones whose intro cutscene already played. */
  seenZones: number[];
  startCutscene: (zoneIndex: number) => void;
  stepCutscene: (dt: number) => void;
  /** Scroll / Space / ↓: finish the line if still appearing, else go to the next one. */
  advanceCutscene: () => void;
  /** ← / Backspace: the line before, shown whole (false on the first line). */
  backCutscene: () => boolean;
  endCutscene: () => void;
  /** Zones count as seen without a cutscene too. */
  markZoneSeen: (zoneIndex: number) => void;
  /** The landmark card that is open, if any. */
  openBeatId: string | null;
  /** Landmarks opened at least once. */
  foundBeats: string[];
  /** Open a stop's letter; `fromEnd` when walking back into it (last page, played in reverse). */
  openBeat: (id: string, fromEnd?: boolean) => void;
  /** A letter read to its end counts as read. */
  finishBeat: (id: string) => void;
  closeBeat: () => void;
  /**
   * The stop whose letter was just closed, and which way the walk left it (1 = on, -1 = back).
   * Turning around there does not replay it: the walk goes on to the stop before.
   */
  leftStop: { id: string; s: number; reach: number; dir: 1 | -1 } | null;
  setLeftStop: (left: { id: string; s: number; reach: number; dir: 1 | -1 } | null) => void;
  /** The page of the open letter being read. */
  letterPage: number;
  /** Which way the last page turn went (1 on, -1 back), for the page animation. */
  letterDir: 1 | -1;
  /** Furthest page reached in each letter (garden beds bloom page by page). */
  letterSeen: Record<string, number>;
  setLetterPage: (page: number) => void;
  s: number;
  sTarget: number;
  v: number;
  lap: 1 | 2;
  zoneIndex: number;
  zoneU: number;
  activeReadStop: string | null;
  introState: IntroState;
  soundOn: boolean;
  reducedMotion: boolean;
  quality: QualityTier;
  coins: number;
  eggs: Record<string, boolean>;
  hasInteracted: boolean;
  zoneDrawerOpen: boolean;
  jumpNonce: number;
  backflipNonce: number;
  diveElapsed: number;
  fastTravel: FastTravelState | null;
  devShowEdges: boolean;
  devWireframe: boolean;
  setProgress: (s: number, v: number) => void;
  setDevShowEdges: (show: boolean) => void;
  setDevWireframe: (wireframe: boolean) => void;
  setSTarget: (sTarget: number) => void;
  nudgeSTarget: (delta: number) => void;
  setIntroState: (introState: IntroState) => void;
  beginDive: () => void;
  stepDive: (dt: number) => void;
  toggleEgg: (key: string) => void;
  setEgg: (key: string, value: boolean) => void;
  setSoundOn: (soundOn: boolean) => void;
  setReducedMotion: (reducedMotion: boolean) => void;
  setQuality: (quality: QualityTier) => void;
  setActiveReadStop: (id: string | null) => void;
  markInteracted: () => void;
  setZoneDrawerOpen: (open: boolean) => void;
  triggerJump: () => void;
  triggerBackflip: () => void;
  startFastTravel: (targetS: number) => void;
  stepFastTravel: (dt: number) => void;
  jumpToZone: (zoneIndex: number) => void;
};

export const usePortfolioStore = create<StoreState>((set, get) => ({
  cutscene: null,
  seenZones: [],
  startCutscene: (zoneIndex) =>
    set((st) => ({
      cutscene: { zoneIndex, t: 0, line: 0, lineStart: 0, release: null },
      seenZones: st.seenZones.includes(zoneIndex) ? st.seenZones : [...st.seenZones, zoneIndex],
      sTarget: st.s,
      v: 0,
    })),
  stepCutscene: (dt) => {
    const c = get().cutscene;
    if (!c) return;
    const t = c.t + dt;
    if (c.release !== null && t - c.release >= CUT_BLEND_OUT) {
      set({ cutscene: null });
      return;
    }
    set({ cutscene: { ...c, t } });
    // a finished line moves on by itself after a short read, so the box never just sits there
    if (c.release === null) {
      const text = (chapterForZone(ZONES[c.zoneIndex].id)?.lines ?? [])[c.line] ?? '';
      const shownAt = c.lineStart + (c.line === 0 ? NARRATION_DELAY : 0.1) + text.length / NARRATION_CPS;
      if (t >= shownAt + NARRATION_HOLD) get().advanceCutscene();
    }
  },
  advanceCutscene: () => {
    const c = get().cutscene;
    if (!c || c.release !== null) return;
    const lines = chapterForZone(ZONES[c.zoneIndex].id)?.lines ?? [];
    const text = lines[c.line] ?? '';
    const shownAt = c.lineStart + (c.line === 0 ? NARRATION_DELAY : 0.1) + text.length / NARRATION_CPS;
    if (c.t < shownAt) {
      // finish this line now
      set({ cutscene: { ...c, lineStart: c.t - 60 } });
    } else if (c.line + 1 < lines.length) {
      set({ cutscene: { ...c, line: c.line + 1, lineStart: c.t } });
    } else {
      set({ cutscene: { ...c, release: c.t } });
    }
  },
  backCutscene: () => {
    const c = get().cutscene;
    if (!c || c.release !== null || c.line === 0) return false;
    const text = (chapterForZone(ZONES[c.zoneIndex].id)?.lines ?? [])[c.line - 1] ?? '';
    // fully shown from now, so it gets its whole read before moving on by itself
    set({ cutscene: { ...c, line: c.line - 1, lineStart: c.t - 0.1 - text.length / NARRATION_CPS } });
    return true;
  },
  endCutscene: () => {
    const c = get().cutscene;
    if (c && c.release === null) set({ cutscene: { ...c, release: c.t } });
  },
  markZoneSeen: (zoneIndex) =>
    set((st) => (st.seenZones.includes(zoneIndex) ? st : { seenZones: [...st.seenZones, zoneIndex] })),
  openBeatId: null,
  foundBeats: [],
  openBeat: (id, fromEnd = false) =>
    set((st) => ({
      openBeatId: id,
      letterPage: fromEnd ? Math.max(0, (LANDMARK_PAGES.get(id) ?? 1) - 1) : 0,
      letterDir: fromEnd ? -1 : 1,
      letterSeen: { ...st.letterSeen, [id]: Math.max(0, st.letterSeen[id] ?? 0) },
      leftStop: null,
    })),
  finishBeat: (id) => set((st) => (st.foundBeats.includes(id) ? st : { foundBeats: [...st.foundBeats, id] })),
  closeBeat: () => set({ openBeatId: null }),
  leftStop: null,
  setLeftStop: (left) => set({ leftStop: left }),
  letterPage: 0,
  letterDir: 1,
  letterSeen: {},
  setLetterPage: (page) =>
    set((st) => {
      const id = st.openBeatId;
      if (!id) return st;
      return { letterPage: page, letterDir: page >= st.letterPage ? 1 : -1, letterSeen: { ...st.letterSeen, [id]: Math.max(page, st.letterSeen[id] ?? 0) } };
    }),
  s: 0,
  sTarget: 0,
  v: 0,
  lap: 1,
  zoneIndex: 0,
  zoneU: 0,
  activeReadStop: null,
  introState: 'loading',
  soundOn: false,
  reducedMotion: false,
  quality: 'high',
  coins: 0,
  eggs: {},
  hasInteracted: false,
  zoneDrawerOpen: false,
  jumpNonce: 0,
  backflipNonce: 0,
  diveElapsed: 0,
  fastTravel: null,
  devShowEdges: true,
  devWireframe: false,

  setDevShowEdges: (devShowEdges) => set({ devShowEdges }),
  setDevWireframe: (devWireframe) => set({ devWireframe }),

  setProgress: (s, v) => {
    const clamped = clampS(s);
    const { zone, u } = zoneAtS(clamped);
    set({ s: clamped, v, zoneIndex: zone.index, zoneU: u });
  },
  setSTarget: (sTarget) => set({ sTarget: clampS(sTarget) }),
  nudgeSTarget: (delta) =>
    set((state) => ({
      sTarget: clampS(state.sTarget + delta),
      hasInteracted: true,
    })),
  setIntroState: (introState) => set({ introState }),
  beginDive: () => {
    const reduced = get().reducedMotion;
    if (reduced) {
      set({ introState: 'walking', diveElapsed: 3.2, s: 0, sTarget: 0 });
    } else {
      set({ introState: 'diving', diveElapsed: 0, s: 0, sTarget: 0 });
    }
  },
  stepDive: (dt) => {
    const next = Math.min(3.2, get().diveElapsed + dt);
    if (next >= 3.2) {
      set({ diveElapsed: 3.2, introState: 'walking' });
    } else {
      set({ diveElapsed: next });
    }
  },
  toggleEgg: (key) =>
    set((state) => ({
      eggs: { ...state.eggs, [key]: !state.eggs[key] },
    })),
  setEgg: (key, value) =>
    set((state) => ({
      eggs: { ...state.eggs, [key]: value },
    })),
  setSoundOn: (soundOn) => set({ soundOn }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setQuality: (quality) => set({ quality }),
  setActiveReadStop: (activeReadStop) => set({ activeReadStop }),
  markInteracted: () => {
    if (!get().hasInteracted) set({ hasInteracted: true });
  },
  setZoneDrawerOpen: (zoneDrawerOpen) => set({ zoneDrawerOpen }),
  triggerJump: () => set((state) => ({ jumpNonce: state.jumpNonce + 1, hasInteracted: true })),
  triggerBackflip: () =>
    set((state) => ({ backflipNonce: state.backflipNonce + 1, hasInteracted: true })),

  startFastTravel: (targetS) => {
    set({ leftStop: null });
    const clamped = clampS(targetS);
    const current = get().s;
    const reduced = get().reducedMotion;
    if (reduced || Math.abs(clamped - current) < 1) {
      const { zone, u } = zoneAtS(clamped);
      set({
        s: clamped,
        sTarget: clamped,
        v: 0,
        zoneIndex: zone.index,
        zoneU: u,
        introState: 'walking',
        fastTravel: null,
        hasInteracted: true,
        zoneDrawerOpen: false,
      });
      return;
    }
    set({
      introState: 'walking',
      fastTravel: {
        active: true,
        fromS: current,
        toS: clamped,
        elapsed: 0,
        duration: 1.6,
      },
      sTarget: clamped,
      v: 0,
      hasInteracted: true,
      zoneDrawerOpen: false,
    });
  },

  stepFastTravel: (dt) => {
    const ft = get().fastTravel;
    if (!ft || !ft.active) return;
    const nextElapsed = Math.min(ft.duration, ft.elapsed + dt);
    const t = nextElapsed / ft.duration;
    // Smooth ease-in-out
    const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const nextS = ft.fromS + (ft.toS - ft.fromS) * eased;
    const { zone, u } = zoneAtS(nextS);
    if (nextElapsed >= ft.duration) {
      set({
        s: ft.toS,
        sTarget: ft.toS,
        v: 0,
        zoneIndex: zone.index,
        zoneU: u,
        fastTravel: null,
      });
    } else {
      set({
        s: nextS,
        zoneIndex: zone.index,
        zoneU: u,
        fastTravel: { ...ft, elapsed: nextElapsed },
      });
    }
  },

  jumpToZone: (zoneIndex) => {
    const targetZone = ZONES[Math.max(0, Math.min(ZONES.length - 1, zoneIndex))];
    if (!targetZone) return;
    get().endCutscene(); // don't carry one zone's narration to another
    get().startFastTravel(targetZone.startS);
  },
}));

export const MAX_ROAD_S = PLANET_CIRCUMFERENCE;

// Dev only: lets local test scripts read and move the walk (never shipped in production builds).
if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
  (window as unknown as { __portfolio?: typeof usePortfolioStore }).__portfolio = usePortfolioStore;
}
