'use client';

import { useEffect, useRef } from 'react';
import { ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { synthAudio } from './synth';

const SOUND_STORAGE_KEY = 'mohit_portfolio_sound';

export function AudioController() {
  const soundOn = usePortfolioStore((state) => state.soundOn);
  const setSoundOn = usePortfolioStore((state) => state.setSoundOn);
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const jumpNonce = usePortfolioStore((state) => state.jumpNonce);
  const prevZoneRef = useRef(zoneIndex);
  const prevJumpRef = useRef(jumpNonce);
  const hydratedRef = useRef(false);

  // Respect saved mute preference ONLY after user explicitly toggles sound (muted by default on visit)
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    try {
      const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === 'off') {
        setSoundOn(false);
      }
    } catch {
      // ignore
    }
  }, [setSoundOn]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, soundOn ? 'on' : 'off');
    } catch {
      // ignore
    }
    const zone = ZONES[zoneIndex] ?? ZONES[0];
    if (soundOn) {
      synthAudio.ensureContext();
      synthAudio.setZonePad(true, zone.palette.night);
    } else {
      synthAudio.setZonePad(false, 0);
    }
  }, [soundOn, zoneIndex]);

  useEffect(() => {
    if (zoneIndex !== prevZoneRef.current) {
      prevZoneRef.current = zoneIndex;
      if (soundOn) synthAudio.playZoneStinger();
    }
  }, [zoneIndex, soundOn]);

  useEffect(() => {
    if (jumpNonce !== prevJumpRef.current) {
      prevJumpRef.current = jumpNonce;
      if (soundOn) synthAudio.playJump();
    }
  }, [jumpNonce, soundOn]);

  return null;
}
