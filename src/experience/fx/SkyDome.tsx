'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, Mesh, ShaderMaterial } from 'three';
import { ZONES, zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';

export function SkyDome() {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new Color(ZONES[0].palette.skyTop) },
          uHorizon: { value: new Color(ZONES[0].palette.skyHorizon) },
          uNight: { value: 0 },
          uTime: { value: 0 },
          uSunPos: { value: [0.35, 0.25, -0.9] },
        },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop;
          uniform vec3 uHorizon;
          uniform float uNight;
          uniform float uTime;
          uniform vec3 uSunPos;
          varying vec3 vDir;

          float hash21(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }

          void main() {
            float h = smoothstep(-0.1, 0.72, vDir.y);
            vec3 col = mix(uHorizon, uTop, h);

            // Sun / Moon disc with crisp ink ring
            vec3 sunDir = normalize(uSunPos);
            float d = acos(clamp(dot(normalize(vDir), sunDir), -1.0, 1.0));
            vec3 discCol = mix(vec3(1.0, 0.85, 0.35), vec3(0.95, 0.96, 1.0), uNight);
            float fillMask = 1.0 - smoothstep(0.068, 0.072, d);
            float ringMask = (1.0 - smoothstep(0.078, 0.082, d)) * smoothstep(0.068, 0.072, d);
            col = mix(col, discCol, fillMask);
            col = mix(col, vec3(0.09, 0.086, 0.11), ringMask);

            // Twinkling stars in night zones
            if (uNight > 0.05 && vDir.y > 0.0) {
              vec2 starGrid = floor(vDir.xz * 75.0);
              vec2 cellUv = fract(vDir.xz * 75.0) - 0.5;
              float starSeed = hash21(starGrid);
              float star = step(0.972, starSeed) * step(length(cellUv), 0.16);
              float twinkle = 0.55 + 0.45 * sin(uTime * 3.0 + starSeed * 40.0);
              col += vec3(star * twinkle * uNight * (1.0 - fillMask));
            }

            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  );

  const cTopA = useMemo(() => new Color(), []);
  const cTopB = useMemo(() => new Color(), []);
  const cHorA = useMemo(() => new Color(), []);
  const cHorB = useMemo(() => new Color(), []);
  const indigo = useMemo(() => new Color('#1C1F4A'), []);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((stateClock) => {
    const { s, reducedMotion, introState } = usePortfolioStore.getState();
    const mat = meshRef.current?.material as ShaderMaterial | undefined;
    if (!mat) return;

    if (introState === 'loading' || introState === 'title') {
      mat.uniforms.uTop.value.copy(indigo);
      mat.uniforms.uHorizon.value.copy(indigo);
      mat.uniforms.uNight.value = 0.85;
      mat.uniforms.uTime.value = reducedMotion ? 0 : stateClock.clock.elapsedTime;
      return;
    }

    const { zone, u } = zoneAtS(s);
    const nextZone = ZONES[(zone.index + 1) % ZONES.length];
    const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
    const t = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
    const smooth = t * t * (3 - 2 * t);

    cTopA.set(zone.palette.skyTop).lerp(cTopB.set(nextZone.palette.skyTop), smooth);
    cHorA.set(zone.palette.skyHorizon).lerp(cHorB.set(nextZone.palette.skyHorizon), smooth);

    const night = zone.palette.night + (nextZone.palette.night - zone.palette.night) * smooth;
    // Zone 1 sunrise: sun climbs from 8 deg to 20 deg across Zone 1
    const sunElevDeg = zone.index === 0 ? 8 + u * 12 : 24 - night * 10;
    const sunElevRad = (sunElevDeg * Math.PI) / 180;

    mat.uniforms.uTop.value.copy(cTopA);
    mat.uniforms.uHorizon.value.copy(cHorA);
    mat.uniforms.uNight.value = night;
    mat.uniforms.uTime.value = reducedMotion ? 0 : stateClock.clock.elapsedTime;
    mat.uniforms.uSunPos.value = [0.32, Math.sin(sunElevRad), -Math.cos(sunElevRad)];
  });

  return (
    <mesh ref={meshRef} material={material} renderOrder={-10}>
      <sphereGeometry args={[220, 32, 20]} />
    </mesh>
  );
}
