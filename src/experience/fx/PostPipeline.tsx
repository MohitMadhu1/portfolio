'use client';

import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, EffectPass, NormalPass, RenderPass } from 'postprocessing';
import { Color } from 'three';
import { ZONES, zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { SketchEffect } from './SketchEffect';

export function PostPipeline() {
  const { gl, scene, camera, size } = useThree();

  const { composer, effect } = useMemo(() => {
    const comp = new EffectComposer(gl, { multisampling: 0 });
    const renderPass = new RenderPass(scene, camera);
    const normalPass = new NormalPass(scene, camera);
    const sketchEffect = new SketchEffect(normalPass.texture);
    const effectPass = new EffectPass(camera, sketchEffect);
    comp.addPass(renderPass);
    comp.addPass(normalPass);
    comp.addPass(effectPass);
    return { composer: comp, effect: sketchEffect };
  }, [gl, scene, camera]);

  const inkColA = useMemo(() => new Color('#17161C'), []);
  const inkColB = useMemo(() => new Color(), []);
  const baseInk = useMemo(() => new Color('#17161C'), []);

  useEffect(() => {
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height]);

  useEffect(() => {
    return () => {
      composer.dispose();
    };
  }, [composer]);

  useFrame((stateClock, delta) => {
    const { s, reducedMotion, quality, devShowEdges, introState, diveElapsed } =
      usePortfolioStore.getState();
    const { zone, u } = zoneAtS(s);
    const nextZone = ZONES[(zone.index + 1) % ZONES.length];
    const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
    const t = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
    const smooth = t * t * (3 - 2 * t);
    const night = zone.palette.night + (nextZone.palette.night - zone.palette.night) * smooth;

    // Local color-tinted ink: mix(#17161C, darken(ground, 60%), 0.35)
    inkColA.set(zone.palette.ground).multiplyScalar(0.32).lerp(baseInk, 0.65);
    inkColB.set(nextZone.palette.ground).multiplyScalar(0.32).lerp(baseInk, 0.65);
    inkColA.lerp(inkColB, smooth);

    // Zone 5 AR scanlines + 0.48..0.52 wireframe flip
    let arMode = 0;
    if (zone.index === 4) {
      const fadeIn = Math.min(1, u / 0.1);
      const fadeOut = u > 0.95 ? Math.max(0, (1 - u) / 0.05) : 1;
      const flipBoost = !reducedMotion && u >= 0.48 && u <= 0.52 ? 1.0 : 0.7;
      arMode = flipBoost * fadeIn * fadeOut;
    }

    // Zone 6 8-bit level-up pixelation (u = 0.78..0.84)
    const pixelate = !reducedMotion && zone.index === 5 && u >= 0.78 && u <= 0.84 ? 6.0 : 0;

    const edgeStrength = quality === 'low' || devShowEdges === false ? 0 : 1;

    // Barrel lens ramps 0.5 -> 0.16 during intro dive
    let k = reducedMotion ? 0.05 : 0.16;
    if (!reducedMotion && introState === 'diving') {
      const diveT = Math.min(1, diveElapsed / 2.6);
      k = 0.5 * (1 - diveT) + 0.16 * diveT;
    }

    effect.updateState({
      k,
      time: stateClock.clock.elapsedTime,
      boil: reducedMotion ? 0 : 1,
      night,
      edgeStrength,
      width: size.width,
      height: size.height,
      lineColor: inkColA,
      arMode,
      pixelate,
    });
    composer.render(delta);
  }, 1);

  return null;
}
