'use client';

import { useEffect, useMemo, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Color, type Group, InstancedMesh, Object3D } from 'three';
import type { HeatmapSummary } from '@/content/githubHeatmap';
import { PLANET_CIRCUMFERENCE, ZONES } from '@/content/zones';
import { usePortfolioStore } from '@/experience/state/store';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from '@/experience/world/placement';

function DistrictProp({
  s,
  lateral,
  yaw = 0,
  children,
}: {
  s: number;
  lateral: number;
  yaw?: number;
  children: React.ReactNode;
}) {
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(s);
    return {
      pos: planetPositionAt(s, lateral + offset.lateral, offset.elevation),
      quat: planetQuaternionAt(s, lateral + offset.lateral, yaw),
    };
  }, [s, lateral, yaw]);

  return (
    <group position={pos} quaternion={quat}>
      {children}
    </group>
  );
}

const degToS = (deg: number) => (deg / 360) * PLANET_CIRCUMFERENCE;

export function Z07ProjectDistrict({ heatmap }: { heatmap?: HeatmapSummary }) {
  const zone = ZONES[6];
  const sub = zone.subZones!;
  const subS = (subIdx: number, u: number) => {
    const start = degToS(sub[subIdx].arcStartDeg);
    const len = degToS(sub[subIdx].arcEndDeg - sub[subIdx].arcStartDeg);
    return start + u * len;
  };

  // Commit Garden: one plant per real day of GitHub activity over the last ~4 months
  const gardenRef = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const gardenCells = useMemo(() => {
    const out: { x: number; z: number; level: number; height: number; color: string }[] = [];
    const colors = ['#D9CFC4', '#9BE9A8', '#40C463', '#30A14E', '#216E39'];
    const weeks = heatmap?.weeks ?? [];
    const pitch = Math.min(0.3, 5.6 / Math.max(1, weeks.length));
    weeks.forEach((days, w) => {
      days.forEach((day) => {
        const d = new Date(`${day.date}T00:00:00Z`).getUTCDay();
        out.push({
          x: (w - (weeks.length - 1) / 2) * pitch,
          z: (d - 3) * 0.14,
          level: day.level,
          height: 0.08 + day.level * 0.18,
          color: colors[day.level] ?? colors[0],
        });
      });
    });
    return out;
  }, [heatmap]);
  const gardenPlant = Math.min(0.2, (5.6 / Math.max(1, heatmap?.weeks.length ?? 1)) * 0.7);

  useEffect(() => {
    if (!gardenRef.current) return;
    const col = new Color();
    gardenCells.forEach((cell, idx) => {
      dummy.position.set(cell.x, cell.height * 0.5, cell.z);
      dummy.scale.set(gardenPlant, cell.height, 0.1);
      dummy.updateMatrix();
      gardenRef.current!.setMatrixAt(idx, dummy.matrix);
      gardenRef.current!.setColorAt(idx, col.set(cell.color));
    });
    gardenRef.current.instanceMatrix.needsUpdate = true;
    if (gardenRef.current.instanceColor) gardenRef.current.instanceColor.needsUpdate = true;
  }, [gardenCells, dummy, gardenPlant]);

  // Animated machines across 7a-7d
  const sawRef = useRef<Group>(null);
  const beesRef = useRef<Group>(null);
  const stopwatchHandRef = useRef<Group>(null);
  const gnnNodesRef = useRef<Group>(null);
  const stampRef = useRef<Group>(null);

  useFrame((stateClock) => {
    const { s, reducedMotion } = usePortfolioStore.getState();
    const t = reducedMotion ? 0 : stateClock.clock.elapsedTime;

    // 7a Tree-sitter saw + Celery worker bees
    if (sawRef.current) sawRef.current.rotation.z = t * 4.5;
    if (beesRef.current) {
      beesRef.current.children.forEach((bee, idx) => {
        bee.position.x = Math.sin(t * 2.5 + idx * 1.4) * 1.1;
        bee.position.y = 1.6 + Math.cos(t * 3.5 + idx) * 0.25;
      });
    }

    // 7b Stopwatch hand sweeps under 5 s
    if (stopwatchHandRef.current) {
      const s7b = subS(1, 0.5);
      const prog = Math.max(0, Math.min(1, 1 - Math.abs(s - s7b) / 6));
      stopwatchHandRef.current.rotation.z = -prog * Math.PI * 1.5;
    }

    // 7c Graph Observatory floating constellation nodes
    if (gnnNodesRef.current) {
      gnnNodesRef.current.children.forEach((node, idx) => {
        node.position.y = 3.2 + Math.sin(t * 1.6 + idx * 0.9) * 0.35;
      });
    }

    // 7c FAKE stamp drops as character passes u=0.80
    if (stampRef.current) {
      const sStamp = subS(2, 0.8);
      const stampT = Math.max(0, Math.min(1, 1 - Math.abs(s - sStamp) / 3));
      stampRef.current.position.y = 3.2 - stampT * 0.7;
    }

    // Commit Garden wave growth as character approaches start of Zone 7
    if (gardenRef.current) {
      const wave = Math.max(0.15, Math.min(1, 1 - (zone.startS + 2 - s) / 14));
      gardenRef.current.scale.y = wave;
    }
  });

  const hasActivity = !!heatmap && heatmap.source !== 'unavailable' && gardenCells.length > 0;

  return (
    <group name="z07-project-district-kit">
      {/* Commit Garden at the entrance: real GitHub activity only, hidden if GitHub can't be reached */}
      {hasActivity ? (
      <DistrictProp s={zone.startS + 1.4} lateral={-4.6} yaw={0.35}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[6.2, 0.1, 1.3]} />
          <meshToonMaterial color="#7A4A2A" />
        </mesh>
        <instancedMesh ref={gardenRef} args={[undefined, undefined, gardenCells.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshToonMaterial />
        </instancedMesh>
        <Text
          position={[0, 1.15, 0]}
          fontSize={0.18}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
        >
          {`COMMIT GARDEN · ${heatmap.totalContributions} contributions in 4 months`}
        </Text>
      </DistrictProp>
      ) : null}

      {/* Parked Indian Auto-Rickshaw (yellow-green three-wheeler) */}
      <DistrictProp s={subS(0, 0.04)} lateral={3.4} yaw={-0.4}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[1.1, 0.9, 1.8]} />
          <meshToonMaterial color="#2F9E44" />
        </mesh>
        <mesh position={[0, 1.2, 0.1]} castShadow>
          <boxGeometry args={[1.12, 0.5, 1.5]} />
          <meshToonMaterial color="#FFC61A" />
        </mesh>
      </DistrictProp>

      {/* 7a Repo Library (AntiRAGing) */}
      <DistrictProp s={subS(0, 0.32)} lateral={-6.4}>
        <mesh position={[0, 2.8, 0]} castShadow>
          <boxGeometry args={[3.8, 5.6, 5.0]} />
          <meshToonMaterial color="#D9F7FF" />
        </mesh>
        {/* Tree-sitter saw + Celery bees + PGVECTOR vault + REDIS tank */}
        <group ref={sawRef} position={[2.2, 1.4, -1.0]}>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.7, 0.7, 0.08, 12]} />
            <meshToonMaterial color="#0F9BD8" />
          </mesh>
        </group>
        <mesh position={[2.2, 1.2, 1.2]} castShadow>
          <cylinderGeometry args={[0.5, 0.5, 1.8, 12]} />
          <meshToonMaterial color="#E10600" />
        </mesh>
        <group ref={beesRef} position={[2.4, 0, 0]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 1.6, -0.8 + i * 0.8]}>
              <sphereGeometry args={[0.16, 8, 8]} />
              <meshToonMaterial color="#FFC61A" />
            </mesh>
          ))}
        </group>
      </DistrictProp>
      <DistrictProp s={subS(0, 0.9)} lateral={3.6} yaw={-0.3}>
        <Text
          position={[0, 2.35, 0]}
          fontSize={0.22}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
        >
          2026
        </Text>
      </DistrictProp>

      {/* 7b Echo Factory (MockBack) */}
      <DistrictProp s={subS(1, 0.35)} lateral={-6.6}>
        <mesh position={[0, 2.5, 0]} castShadow>
          <boxGeometry args={[3.8, 5.0, 5.4]} />
          <meshToonMaterial color="#B9A8FF" />
        </mesh>
        {/* 3 Docker Compose service containers */}
        {['#FF2E63', '#00B894', '#17161C'].map((col, idx) => (
          <mesh key={col} position={[2.4, 0.9, -1.4 + idx * 1.4]} castShadow>
            <boxGeometry args={[1.0, 1.2, 1.0]} />
            <meshToonMaterial color={col} />
          </mesh>
        ))}
      </DistrictProp>
      <DistrictProp s={subS(1, 0.5)} lateral={6.0}>
        {/* Giant Stopwatch frame */}
        <mesh position={[0, 2.4, 0]} rotation={[0, -0.35, 0]}>
          <torusGeometry args={[1.2, 0.14, 8, 24]} />
          <meshToonMaterial color="#7C5CFF" />
        </mesh>
        <group ref={stopwatchHandRef} position={[0, 2.4, 0]} rotation={[0, -0.35, 0]}>
          <mesh position={[0, 0.45, 0.08]}>
            <boxGeometry args={[0.08, 0.9, 0.06]} />
            <meshBasicMaterial color="#17161C" />
          </mesh>
        </group>
      </DistrictProp>
      <DistrictProp s={subS(1, 0.9)} lateral={3.6} yaw={-0.3}>
        <Text
          position={[0, 2.35, 0]}
          fontSize={0.22}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
        >
          2026
        </Text>
      </DistrictProp>

      {/* 7c Graph Observatory (Gameplay glitch detection GNN — private, no repo/demo doors) */}
      <DistrictProp s={subS(2, 0.25)} lateral={-6.5}>
        <mesh position={[0, 1.2, 0]} castShadow>
          <cylinderGeometry args={[2.4, 2.8, 2.4, 14]} />
          <meshToonMaterial color="#1D2A6B" />
        </mesh>
        <mesh position={[0, 2.4, 0]} castShadow>
          <sphereGeometry args={[2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshToonMaterial color="#B28CFF" />
        </mesh>
      </DistrictProp>
      <DistrictProp s={subS(2, 0.35)} lateral={0}>
        <group ref={gnnNodesRef}>
          {[
            [-2.2, 3.2, -1],
            [-0.8, 4.1, 0.4],
            [0.9, 3.8, -0.5],
            [2.3, 3.4, 0.6],
            [0, 4.8, 0],
          ].map(([nx, ny, nz], idx) => (
            <mesh key={idx} position={[nx, ny, nz]}>
              <icosahedronGeometry args={[0.24, 0]} />
              <meshBasicMaterial color="#B28CFF" />
            </mesh>
          ))}
        </group>
      </DistrictProp>
      <DistrictProp s={subS(2, 0.8)} lateral={0}>
        <group ref={stampRef} position={[0, 3.2, 0]}>
          <mesh>
            <boxGeometry args={[2.2, 0.7, 0.35]} />
            <meshBasicMaterial color="#E10600" />
          </mesh>
          <Text
            position={[0, 0, 0.2]}
            fontSize={0.28}
            color="#FFFFFF"
            anchorX="center"
            anchorY="middle"
          >
            FAKE
          </Text>
        </group>
      </DistrictProp>

      {/* 7d BillBhai Bazaar (Kirana Shop + Receipt + 7 Role Pyramid + Hindi/Gujarati shop sign) */}
      <DistrictProp s={subS(3, 0.25)} lateral={-6.2}>
        <mesh position={[0, 2.2, 0]} castShadow>
          <boxGeometry args={[3.8, 4.4, 4.8]} />
          <meshToonMaterial color="#8FE3B0" />
        </mesh>
        <mesh position={[2.1, 3.2, 0]}>
          <boxGeometry args={[0.1, 0.7, 3.4]} />
          <meshBasicMaterial color="#F4F1E8" />
        </mesh>
        <Text
          position={[2.18, 3.2, 0]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={0.22}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
        >
          BILLBHAI · बिलभाई · બિલભાઈ
        </Text>
      </DistrictProp>
      <DistrictProp s={subS(3, 0.4)} lateral={0}>
        {/* Curling receipt ribbon across road */}
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.0, 3.6]} />
          <meshBasicMaterial color="#FFFDF8" />
        </mesh>
      </DistrictProp>
      <DistrictProp s={subS(3, 0.92)} lateral={3.4} yaw={-0.3}>
        <Text
          position={[0, 2.35, 0]}
          fontSize={0.22}
          color="#17161C"
          anchorX="center"
          anchorY="middle"
        >
          2026
        </Text>
      </DistrictProp>
    </group>
  );
}
