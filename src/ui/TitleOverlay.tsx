'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { CV } from '@/content/cv';
import { synthAudio } from '@/experience/audio/synth';
import { usePortfolioStore } from '@/experience/state/store';
import { TitleTiles } from '@/ui/WalkGuide';

export function TitleOverlay() {
  const introState = usePortfolioStore((state) => state.introState);
  const beginDive = usePortfolioStore((state) => state.beginDive);
  const soundOn = usePortfolioStore((state) => state.soundOn);

  useEffect(() => {
    if (introState !== 'title') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (soundOn) synthAudio.playClick();
        beginDive();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [introState, beginDive, soundOn]);

  if (introState !== 'title') return null;

  return (
    <div className="title-overlay" data-hud="true">
      <div className="title-stack">
        <h1 className="title-name">{CV.identity.shortName}</h1>
        <div className="title-plate">{CV.identity.tagline}</div>
        <button
          type="button"
          className="start-slab"
          onClick={() => {
            synthAudio.ensureContext();
            if (soundOn) synthAudio.playClick();
            beginDive();
          }}
        >
          START WALKING
        </button>
        <Link className="title-skip" href="/resume">
          Skip to résumé →
        </Link>
        <TitleTiles />
        <p className="title-hint">
          he walks by himself · tap Skip ahead to hurry
        </p>
      </div>
    </div>
  );
}
