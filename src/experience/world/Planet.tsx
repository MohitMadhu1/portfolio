'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  Float32BufferAttribute,
  type Group,
  InstancedMesh,
  Object3D,
  SphereGeometry,
  Vector3,
} from 'three';
import type { HeatmapSummary } from '@/content/githubHeatmap';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, ZONES, zoneAtS } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { Road } from './Road';
import { ZoneMount } from './ZoneMount';
import { planetDirectionAt } from './placement';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function generateFarProps() {
  const trees: { pos: Vector3; dir: Vector3; scale: number; color: string }[] = [];
  const blocks: { pos: Vector3; dir: Vector3; scale: [number, number, number]; color: string }[] =
    [];
  let seed = 42;
  const rnd = (min: number, max: number) => {
    seed = (seed * 16807) % 2147483647;
    return min + (max - min) * ((seed - 1) / 2147483646);
  };

  for (let i = 0; i < 110; i += 1) {
    const s = rnd(0, PLANET_CIRCUMFERENCE);
    const side = rnd(0, 1) < 0.5 ? -1 : 1;
    const lat = side * rnd(24, 58);
    const dir = planetDirectionAt(s, lat);
    const pos = dir.clone().multiplyScalar(PLANET_RADIUS + 0.15);
    const { zone } = zoneAtS(s);
    if (i % 3 === 0) {
      blocks.push({
        pos,
        dir,
        scale: [rnd(1.8, 3.6), rnd(2.2, 6.0), rnd(1.8, 3.6)],
        color: zone.palette.ground,
      });
    } else {
      trees.push({
        pos,
        dir,
        scale: rnd(1.0, 2.2),
        color: zone.palette.night > 0.4 ? '#4F6D9E' : '#5DBB4A',
      });
    }
  }
  return { trees, blocks };
}

export function Planet({ heatmap }: { heatmap?: HeatmapSummary }) {
  const planetGroupRef = useRef<Group>(null);
  const treesRef = useRef<InstancedMesh>(null);
  const blocksRef = useRef<InstancedMesh>(null);

  const planetGeo = useMemo(() => {
    const geo = new SphereGeometry(PLANET_RADIUS, 128, 72);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const v = new Vector3();
    const cA = new Color();
    const cB = new Color();

    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).normalize();
      const lateralMeters = Math.asin(Math.max(-1, Math.min(1, v.x))) * PLANET_RADIUS;
      let a = Math.atan2(-v.z, v.y);
      if (a < 0) a += Math.PI * 2;
      const s = (a / (Math.PI * 2)) * PLANET_CIRCUMFERENCE;

      const { zone, u } = zoneAtS(s);
      const nextZone = ZONES[(zone.index + 1) % ZONES.length];
      cA.set(zone.palette.ground);
      cB.set(nextZone.palette.ground);
      const blendWidthM = 6;
      const blendStartU = Math.max(0.5, 1 - blendWidthM / zone.lengthS);
      const blend = smoothstep(blendStartU, 1, u);
      cA.lerp(cB, blend);

      // Gentle relief outside the road band (±3.5 m kept clean)
      const hillMask = smoothstep(3.5, 10, Math.abs(lateralMeters));
      const bump =
        hillMask * 0.55 * (Math.sin(v.x * 13 + v.z * 9) + 0.5 * Math.cos(v.y * 17 - v.x * 7));
      pos.setXYZ(
        i,
        v.x * (PLANET_RADIUS + bump),
        v.y * (PLANET_RADIUS + bump),
        v.z * (PLANET_RADIUS + bump),
      );

      colors[i * 3] = cA.r;
      colors[i * 3 + 1] = cA.g;
      colors[i * 3 + 2] = cA.b;
    }

    geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Far-planet instanced trees and rooftops (> ±22 m) so horizon and orbit views look full
  const farProps = useMemo(() => generateFarProps(), []);

  useEffect(() => {
    const dummy = new Object3D();
    const up = new Vector3(0, 1, 0);
    const col = new Color();

    if (treesRef.current) {
      farProps.trees.forEach((t, idx) => {
        dummy.position.copy(t.pos).addScaledVector(t.dir, t.scale * 0.9);
        dummy.quaternion.setFromUnitVectors(up, t.dir);
        dummy.scale.setScalar(t.scale);
        dummy.updateMatrix();
        treesRef.current!.setMatrixAt(idx, dummy.matrix);
        treesRef.current!.setColorAt(idx, col.set(t.color));
      });
      treesRef.current.instanceMatrix.needsUpdate = true;
      if (treesRef.current.instanceColor) treesRef.current.instanceColor.needsUpdate = true;
    }

    if (blocksRef.current) {
      farProps.blocks.forEach((b, idx) => {
        dummy.position.copy(b.pos).addScaledVector(b.dir, b.scale[1] * 0.45);
        dummy.quaternion.setFromUnitVectors(up, b.dir);
        dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
        dummy.updateMatrix();
        blocksRef.current!.setMatrixAt(idx, dummy.matrix);
        blocksRef.current!.setColorAt(idx, col.set(b.color));
      });
      blocksRef.current.instanceMatrix.needsUpdate = true;
      if (blocksRef.current.instanceColor) blocksRef.current.instanceColor.needsUpdate = true;
    }
  }, [farProps]);

  useEffect(() => {
    return () => {
      planetGeo.dispose();
    };
  }, [planetGeo]);

  useFrame(() => {
    const s = usePortfolioStore.getState().s;
    if (planetGroupRef.current) {
      planetGroupRef.current.rotation.x = s / PLANET_RADIUS;
    }
  });

  return (
    <group position={[0, -PLANET_RADIUS, 0]}>
      <group ref={planetGroupRef}>
        <mesh geometry={planetGeo} receiveShadow>
          <meshToonMaterial vertexColors />
        </mesh>

        <instancedMesh ref={treesRef} args={[undefined, undefined, farProps.trees.length]}>
          <icosahedronGeometry args={[1, 1]} />
          <meshToonMaterial />
        </instancedMesh>

        <instancedMesh ref={blocksRef} args={[undefined, undefined, farProps.blocks.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshToonMaterial />
        </instancedMesh>

        <Road />
        <ZoneMount heatmap={heatmap} />
      </group>
    </group>
  );
}
