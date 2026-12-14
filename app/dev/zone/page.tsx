'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PLANET_CIRCUMFERENCE, ZONES } from '@/content/zones';
import { Experience } from '@/experience/Experience';
import { resolveZoneBeats } from '@/experience/info/reveal';
import { usePortfolioStore } from '@/experience/state/store';

function DevZoneOverlay() {
  const searchParams = useSearchParams();
  const initialZ = Math.max(1, Math.min(12, Number(searchParams.get('z') ?? '1') || 1));

  const s = usePortfolioStore((state) => state.s);
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const zoneU = usePortfolioStore((state) => state.zoneU);
  const devShowEdges = usePortfolioStore((state) => state.devShowEdges);
  const setDevShowEdges = usePortfolioStore((state) => state.setDevShowEdges);
  const setSTarget = usePortfolioStore((state) => state.setSTarget);
  const setProgress = usePortfolioStore((state) => state.setProgress);
  const setIntroState = usePortfolioStore((state) => state.setIntroState);
  const jumpToZone = usePortfolioStore((state) => state.jumpToZone);

  const [showReadOverlay, setShowReadOverlay] = useState(true);
  const [fps, setFps] = useState(60);

  useEffect(() => {
    setIntroState('walking');
    const z = ZONES[initialZ - 1];
    if (z) {
      setProgress(z.startS, 0);
      setSTarget(z.startS);
    }
  }, [initialZ, setIntroState, setProgress, setSTarget]);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const currentZone = ZONES[zoneIndex] ?? ZONES[0];
  const beats = useMemo(() => resolveZoneBeats(currentZone), [currentZone]);

  // Estimate projected cap height at 1280x720 for read-stop signs (Rule 9.10: >= 18 px)
  const capHeightPx720 = useMemo(() => {
    const fovRad = (58 * Math.PI) / 180;
    const worldFontSize = 0.21; // Sign <Text fontSize={0.21}>
    const readDist = 4.6 + 2.0; // camera distance at read stop
    return Math.round((worldFontSize / (2 * readDist * Math.tan(fovRad / 2))) * 720);
  }, []);

  return (
    <>
      <aside
        data-hud="true"
        style={{
          position: 'fixed',
          top: 72,
          left: 16,
          zIndex: 40,
          width: 320,
          maxHeight: 'calc(100vh - 96px)',
          overflowY: 'auto',
          background: '#FFFDF8',
          border: '2.5px solid #17161C',
          borderRadius: 14,
          boxShadow: '4px 4px 0 #17161C',
          padding: 12,
          fontSize: 13,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Zone Editor (dev)</strong>
          <span>{fps} fps</span>
        </div>

        <label style={{ display: 'block', marginTop: 8 }}>
          Zone:
          <select
            value={zoneIndex}
            onChange={(e) => jumpToZone(Number(e.target.value))}
            style={{ width: '100%', marginTop: 4, padding: 4 }}
          >
            {ZONES.map((z) => (
              <option key={z.id} value={z.index}>
                {z.index + 1}. {z.title}
              </option>
            ))}
          </select>
        </label>

        <label style={{ display: 'block', marginTop: 8 }}>
          s = {s.toFixed(1)} m / {PLANET_CIRCUMFERENCE.toFixed(1)} m (u = {zoneU.toFixed(2)})
          <input
            type="range"
            min={0}
            max={PLANET_CIRCUMFERENCE}
            step={0.1}
            value={s}
            onChange={(e) => {
              const val = Number(e.target.value);
              setProgress(val, 0);
              setSTarget(val);
            }}
            style={{ width: '100%' }}
          />
        </label>

        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <label>
            <input
              type="checkbox"
              checked={devShowEdges}
              onChange={(e) => setDevShowEdges(e.target.checked)}
            />{' '}
            Edge pass
          </label>
          <label>
            <input
              type="checkbox"
              checked={showReadOverlay}
              onChange={(e) => setShowReadOverlay(e.target.checked)}
            />{' '}
            Read-stop check
          </label>
        </div>

        {showReadOverlay ? (
          <div
            style={{
              marginTop: 8,
              padding: '6px 8px',
              borderRadius: 8,
              border: `2px solid ${capHeightPx720 >= 18 ? '#2F9E44' : '#E10600'}`,
              background: capHeightPx720 >= 18 ? '#EBFBEE' : '#FFF5F5',
            }}
          >
            Sign cap height @1280×720: <strong>{capHeightPx720} px</strong> (min 18 px)
          </div>
        ) : null}

        <div style={{ marginTop: 10 }}>
          <strong>Beats ({beats.length})</strong>
          <ul style={{ listStyle: 'none', padding: 0, margin: '6px 0 0', display: 'grid', gap: 4 }}>
            {beats.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={() => {
                    setProgress(b.s, 0);
                    setSTarget(b.s);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '4px 6px',
                    border: '1.5px solid #17161C',
                    borderRadius: 6,
                    background: Math.abs(b.s - s) < 1.2 ? '#FFE3B8' : '#F4F1E8',
                    cursor: 'pointer',
                    fontSize: 12,
                  }}
                >
                  [{b.beat.type}] u={b.beat.u.toFixed(2)} — {b.beat.text?.[0] ?? b.id}
                  {b.beat.readStop ? ' ★' : ''}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {showReadOverlay && capHeightPx720 < 18 ? (
        <div
          style={{
            position: 'fixed',
            inset: 8,
            border: '4px solid #E10600',
            pointerEvents: 'none',
            zIndex: 50,
          }}
        />
      ) : null}
    </>
  );
}

export default function DevZonePage() {
  return (
    <>
      <Experience />
      <Suspense fallback={null}>
        <DevZoneOverlay />
      </Suspense>
    </>
  );
}
