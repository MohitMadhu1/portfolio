'use client';

import { useEffect, useMemo } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, ZONES, zoneAtS } from '@/content/zones';
import { planetDirectionAt, roadOffsetAtS } from './placement';

export function Road() {
  const roadGeo = useMemo(() => {
    const segments = 720;
    const roadHalfWidth = 1.6;
    const curbOuter = 1.95;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const right = new Vector3();
    const colRoad = new Color();
    const colNext = new Color();
    const colCurb = new Color('#E4DEC9');

    // 4 vertices across per ring: left curb outer, left road edge, right road edge, right curb outer
    const offsets = [-curbOuter, -roadHalfWidth, roadHalfWidth, curbOuter];

    for (let i = 0; i <= segments; i += 1) {
      const s = (i / segments) * PLANET_CIRCUMFERENCE;
      const { lateral, elevation } = roadOffsetAtS(s);
      const { zone, u } = zoneAtS(s);
      const nextZone = ZONES[(zone.index + 1) % ZONES.length];
      const blendStart = Math.max(0.5, 1 - 6 / zone.lengthS);
      const t = Math.max(0, Math.min(1, (u - blendStart) / Math.max(1e-4, 1 - blendStart)));
      const smooth = t * t * (3 - 2 * t);

      colRoad.set(zone.palette.road).lerp(colNext.set(nextZone.palette.road), smooth);

      const centerDir = planetDirectionAt(s, lateral);
      const forward = planetDirectionAt(s + 0.5, lateral)
        .sub(centerDir)
        .normalize();
      right.crossVectors(forward, centerDir).normalize();

      const centerPos = centerDir.clone().multiplyScalar(PLANET_RADIUS + elevation + 0.05);

      for (let j = 0; j < offsets.length; j += 1) {
        const x = offsets[j];
        const vPos = centerPos.clone().addScaledVector(right, x);
        // Project onto sphere radius so curb sits cleanly on curvature
        const heightOffset = j === 0 || j === 3 ? 0.02 : 0.06;
        vPos.normalize().multiplyScalar(PLANET_RADIUS + elevation + heightOffset);
        positions.push(vPos.x, vPos.y, vPos.z);

        const c = j === 0 || j === 3 ? colCurb : colRoad;
        colors.push(c.r, c.g, c.b);
      }

      if (i < segments) {
        const base = i * 4;
        const next = (i + 1) * 4;
        for (let strip = 0; strip < 3; strip += 1) {
          indices.push(base + strip, next + strip, base + strip + 1);
          indices.push(base + strip + 1, next + strip, next + strip + 1);
        }
      }
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      roadGeo.dispose();
    };
  }, [roadGeo]);

  return (
    <mesh geometry={roadGeo} receiveShadow>
      <meshToonMaterial vertexColors />
    </mesh>
  );
}
