'use client';

import Link from 'next/link';
import { Suspense, useEffect, useRef, useSyncExternalStore } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { PCFShadowMap } from 'three';
import { CV } from '@/content/cv';
import type { HeatmapSummary } from '@/content/githubHeatmap';
import { AudioController } from '@/experience/audio/AudioEngine';
import { IntroDiveScene } from '@/experience/camera/IntroDive';
import { MonsoonRain } from '@/experience/fx/MonsoonRain';
import { ContinueButton } from '@/ui/ContinueButton';
import { useProgressInput } from '@/experience/input/useProgressInput';
import { detectInitialQualityTier, dprForTier } from '@/experience/perf/quality';
import { usePortfolioStore } from '@/experience/state/store';
import { Boy } from '@/experience/street/Boy';
import { InkRenderer } from '@/experience/street/InkRenderer';
import { StreetCamera } from '@/experience/street/StreetCamera';
import { StreetWorld } from '@/experience/street/StreetWorld';
import { A11yMirror } from '@/ui/A11yMirror';
import { Hud } from '@/ui/Hud';
import { Loader } from '@/ui/Loader';
import { AreaTitle } from '@/ui/AreaTitle';
import { SectionBanner } from '@/ui/SectionBanner';
import { OutroOverlay } from '@/ui/OutroOverlay';
import { StoryBox } from '@/ui/StoryBox';
import { WalkCoach } from '@/ui/WalkGuide';
import { TitleOverlay } from '@/ui/TitleOverlay';

let cachedWebglSupport: boolean | null = null;

function hasWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  try {
    const canvas = document.createElement('canvas');
    cachedWebglSupport = Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    cachedWebglSupport = false;
  }
  return cachedWebglSupport;
}

const subscribeNoop = () => () => {};
const getWebGLSnapshot = () => (hasWebGLSupport() ? 'ready' : 'unsupported');
const getWebGLServerSnapshot = () => 'pending' as const;

function SceneRoot({
  containerRef,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  heatmap?: HeatmapSummary;
}) {
  useProgressInput(containerRef);
  const setQuality = usePortfolioStore((state) => state.setQuality);

  return (
    <>
      {/* only steps down, and only on the title screen: a tier change resizes the canvas and
          its buffers, which stalls the GPU for up to a second; mid-walk that reads as a freeze */}
      <PerformanceMonitor
        onDecline={() => {
          const { quality: cur, introState } = usePortfolioStore.getState();
          if (introState !== 'title' || cur === 'low') return;
          setQuality(cur === 'high' ? 'medium' : 'low');
        }}
      />
      <MonsoonRain />
      <Suspense fallback={null}>
        <StreetWorld />
        <Boy />
      </Suspense>
      <IntroDiveScene />
      <StreetCamera />
      <InkRenderer />
    </>
  );
}

export function Experience({ heatmap }: { heatmap?: HeatmapSummary }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglStatus = useSyncExternalStore(subscribeNoop, getWebGLSnapshot, getWebGLServerSnapshot);
  const setReducedMotion = usePortfolioStore((state) => state.setReducedMotion);
  const setQuality = usePortfolioStore((state) => state.setQuality);
  const quality = usePortfolioStore((state) => state.quality);

  useEffect(() => {
    detectInitialQualityTier().then((tier) => setQuality(tier));
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setReducedMotion, setQuality]);

  if (webglStatus === 'unsupported') {
    return (
      <div className="resume-page">
        <div className="resume-card">
          <h1>{CV.identity.name}</h1>
          <p>WebGL is unavailable on this device, so you can read the plain résumé directly.</p>
          <p>
            <Link className="hud-pill" href="/resume">
              Open plain résumé →
            </Link>
          </p>
        </div>
        <A11yMirror />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="viewport-stage" tabIndex={0}>
      <AudioController />
      <Loader />
      <TitleOverlay />
      <Hud />
      <StoryBox />
      <AreaTitle />
      <SectionBanner />
      <OutroOverlay />
      <WalkCoach />
      <ContinueButton />

      {webglStatus === 'ready' ? (
        <Canvas
          shadows={{ type: PCFShadowMap }}
          dpr={dprForTier(quality)}
          camera={{ position: [0, 29, 100], fov: 62, near: 0.15, far: 420 }}
          // opaque and without a screen depth buffer: the ink pass paints every pixel itself
          // (alpha 1) and draws only a full-screen quad here, so the browser needn't blend the
          // canvas over the page, and no depth buffer is cleared that nothing reads
          gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }}
        >
          <SceneRoot containerRef={containerRef} heatmap={heatmap} />
        </Canvas>
      ) : null}

      <A11yMirror />
    </div>
  );
}
