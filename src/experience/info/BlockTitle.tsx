'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BoxGeometry, InstancedMesh, Object3D } from 'three';
import { createOutlineHullMaterial } from '@/experience/fx/OutlineHull';
import { createInkToonMaterial } from '@/experience/fx/ToonMaterial';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';
import { layoutBlockText } from './blockGlyphs';
import { phaseFor } from './reveal';

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function BlockTitle({
  s,
  lines,
  accent,
  placement = 'over',
  lateral = 0,
  height = 4.2,
  cellSize = 0.24,
}: {
  s: number;
  lines: string[];
  accent: string;
  placement?: 'over' | 'L' | 'R' | 'sky';
  lateral?: number;
  height?: number;
  cellSize?: number;
}) {
  const fillRef = useRef<InstancedMesh>(null);
  const hullRef = useRef<InstancedMesh>(null);

  const layout = useMemo(() => layoutBlockText(lines), [lines]);
  const cubeGeo = useMemo(
    () => new BoxGeometry(cellSize * 0.92, cellSize * 0.92, cellSize * 1.15),
    [cellSize],
  );
  const faceMat = useMemo(
    () => createInkToonMaterial({ color: '#F4F1E8', rimColor: accent, rimStrength: 0.2 }),
    [accent],
  );
  const hullMat = useMemo(() => createOutlineHullMaterial({ widthPx: 2.5 }), []);
  const dummy = useMemo(() => new Object3D(), []);

  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    const lat =
      placement === 'over' || placement === 'sky'
        ? offset.lateral
        : (placement === 'L' ? -1 : 1) * lateral + offset.lateral;
    const yaw = placement === 'L' ? 0.36 : placement === 'R' ? -0.36 : 0;
    return {
      pos: planetPositionAt(s, lat, offset.elevation + height),
      quat: planetQuaternionAt(s, lat, yaw),
    };
  }, [s, placement, lateral, height]);

  useEffect(() => {
    return () => {
      cubeGeo.dispose();
      faceMat.dispose();
      hullMat.dispose();
    };
  }, [cubeGeo, faceMat, hullMat]);

  useFrame(() => {
    if (!fillRef.current || !hullRef.current) return;
    const currentS = usePortfolioStore.getState().s;
    const state = phaseFor(s, currentS);
    const total = Math.max(1, layout.cells.length);
    const progress =
      state.phase === 'dormant' ? 0 : state.phase === 'rise' ? state.t : state.phase === 'behind' ? state.reveal : 1;

    layout.cells.forEach((cell, idx) => {
      const staggerStart = (idx / total) * 0.55;
      const localT = Math.max(0, Math.min(1, (progress - staggerStart) / 0.45));
      const eased = localT <= 0 ? 0 : localT >= 1 ? 1 : easeOutBack(localT);
      const dropOffset = (1 - eased) * -2.2;
      const scale = localT <= 0.01 ? 0.0001 : Math.min(1.05, eased);

      dummy.position.set(cell.x * cellSize, cell.y * cellSize + dropOffset, 0);
      dummy.rotation.set(0, 0, (1 - Math.min(1, localT)) * 0.4);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      fillRef.current!.setMatrixAt(idx, dummy.matrix);
      hullRef.current!.setMatrixAt(idx, dummy.matrix);
    });

    fillRef.current.instanceMatrix.needsUpdate = true;
    hullRef.current.instanceMatrix.needsUpdate = true;
    fillRef.current.visible = progress > 0.01;
    hullRef.current.visible = false; // the ink post pass draws the outlines
  });

  return (
    <group position={pos} quaternion={quat}>
      {/* Accent backing bar for gate titles */}
      {placement === 'over' ? (
        <mesh position={[0, -layout.heightCells * cellSize * 0.5 - 0.16, -0.05]}>
          <boxGeometry args={[layout.widthCells * cellSize + 0.8, 0.14, 0.14]} />
          <meshToonMaterial color={accent} />
        </mesh>
      ) : null}
      <instancedMesh
        ref={fillRef}
        args={[cubeGeo, faceMat, Math.max(1, layout.cells.length)]}
        castShadow
      />
      <instancedMesh ref={hullRef} args={[cubeGeo, hullMat, Math.max(1, layout.cells.length)]} />
    </group>
  );
}
