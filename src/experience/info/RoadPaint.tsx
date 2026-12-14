'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, Mesh, MeshBasicMaterial, SRGBColorSpace } from 'three';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { phaseFor } from './reveal';

export function RoadPaint({
  s,
  text,
  color = '#F4F1E8',
}: {
  s: number;
  text: string;
  color?: string;
}) {
  const meshRef = useRef<Mesh>(null);

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = color;
      ctx.font = '800 68px Rubik, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 256, 128, 470);

      // Subtle worn-asphalt speckles
      ctx.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 420; i += 1) {
        const x = ((i * 73) % 500) + 6;
        const y = ((i * 137) % 240) + 8;
        ctx.fillRect(x, y, 3, 2);
      }
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [text, color]);

  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    [texture],
  );

  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    return {
      pos: planetPositionAt(s, offset.lateral, offset.elevation + 0.08),
      quat: planetQuaternionAt(s, offset.lateral, 0),
    };
  }, [s]);

  useEffect(() => {
    return () => {
      texture.dispose();
      material.dispose();
    };
  }, [texture, material]);

  useFrame(() => {
    if (!meshRef.current) return;
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);
    // Brush wipe scales length in smoothly on approach, stays painted behind
    const wipe = state.phase === 'dormant' ? 0 : state.phase === 'rise' ? state.t : 1;
    meshRef.current.visible = wipe > 0.02;
    meshRef.current.scale.set(Math.max(0.01, wipe), 1, 1);
  });

  return (
    <mesh
      ref={meshRef}
      position={pos}
      quaternion={quat}
      rotation={[-Math.PI / 2, 0, 0]}
      material={material}
    >
      {/* Stretched 2.5x along the road (-Z) so it reads cleanly from low chase camera */}
      <planeGeometry args={[2.5, 1.8]} />
    </mesh>
  );
}
