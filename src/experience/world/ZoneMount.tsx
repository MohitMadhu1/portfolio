'use client';

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { HeatmapSummary } from '@/content/githubHeatmap';
import { ZONES, type Zone } from '@/content/zones';
import { ZoneBeatsRenderer } from '@/experience/info/ZoneBeatsRenderer';
import { phaseFor } from '@/experience/info/reveal';
import { usePortfolioStore } from '@/experience/state/store';
import { Z01HelloStreet } from './zones/Z01HelloStreet';
import { Z02CampusQuad } from './zones/Z02CampusQuad';
import { Z03BroadcastCircuit } from './zones/Z03BroadcastCircuit';
import { Z04PageYard } from './zones/Z04PageYard';
import { Z05XRLab } from './zones/Z05XRLab';
import { Z07ProjectDistrict } from './zones/Z07ProjectDistrict';
import { Z08PaperHall } from './zones/Z08PaperHall';
import { Z09TrophyPlaza } from './zones/Z09TrophyPlaza';
import { Z10ClubStreet } from './zones/Z10ClubStreet';
import { Z11ToolboxMarket } from './zones/Z11ToolboxMarket';
import { Z12LighthousePoint } from './zones/Z12LighthousePoint';
import { planetPositionAt, planetQuaternionAt, roadOffsetAtS } from './placement';

type GreyboxProp = {
  id: string;
  s: number;
  lateral: number;
  size: [number, number, number];
  color: string;
  isLandmark?: boolean;
};

function buildZoneGreyboxProps(zone: Zone): GreyboxProp[] {
  const props: GreyboxProp[] = [];
  const count = zone.index === 6 ? 16 : 8;

  // Gateway arch pillars at zone start
  props.push(
    {
      id: `${zone.id}-gate-l`,
      s: zone.startS + 1.0,
      lateral: -2.6,
      size: [0.6, 3.6, 0.6],
      color: zone.palette.accent,
      isLandmark: true,
    },
    {
      id: `${zone.id}-gate-r`,
      s: zone.startS + 1.0,
      lateral: 2.6,
      size: [0.6, 3.6, 0.6],
      color: zone.palette.accent,
      isLandmark: true,
    },
  );

  // Hero-band greybox volumes along the road (1 every ~2.5-3.5 m)
  for (let i = 0; i < count; i += 1) {
    const u = (i + 0.6) / (count + 0.5);
    const s = zone.startS + u * zone.lengthS;
    const side = i % 2 === 0 ? -1 : 1;
    const lateral = side * (4.2 + (i % 3) * 1.4);
    const width = 1.6 + (i % 3) * 0.7;
    const height = i === Math.floor(count / 2) ? 7.2 : 1.8 + (i % 4) * 0.85;
    const depth = 1.8 + (i % 2) * 0.9;
    props.push({
      id: `${zone.id}-box-${i}`,
      s,
      lateral,
      size: [width, height, depth],
      color: i % 3 === 0 ? zone.palette.accent : zone.palette.ground,
      isLandmark: height > 6,
    });
  }

  return props;
}

function GreyboxPropMesh({ prop }: { prop: GreyboxProp }) {
  const groupRef = useRef<Group>(null);
  const { pos, quat } = useMemo(() => {
    const offset = roadOffsetAtS(prop.s);
    const p = planetPositionAt(prop.s, prop.lateral + offset.lateral, offset.elevation);
    const q = planetQuaternionAt(prop.s, prop.lateral + offset.lateral, 0);
    return { pos: p, quat: q };
  }, [prop]);

  useFrame(() => {
    if (!groupRef.current) return;
    const s = usePortfolioStore.getState().s;
    const state = phaseFor(prop.s, s);
    // Landmarks remain visible at silhouette scale over horizon; normal props spring up
    const targetScale = prop.isLandmark
      ? Math.max(0.45, state.reveal)
      : Math.max(0.001, state.reveal);
    groupRef.current.visible = targetScale > 0.01;
    groupRef.current.scale.setScalar(targetScale);
  });

  return (
    <group ref={groupRef} position={pos} quaternion={quat}>
      <mesh position={[0, prop.size[1] / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={prop.size} />
        <meshToonMaterial color={prop.color} />
      </mesh>
    </group>
  );
}

function ZoneEnvironment({
  zone,
  props,
  heatmap,
}: {
  zone: Zone;
  props: GreyboxProp[];
  heatmap?: HeatmapSummary;
}) {
  switch (zone.index) {
    case 0:
      return <Z01HelloStreet />;
    case 1:
      return <Z02CampusQuad />;
    case 2:
      return <Z03BroadcastCircuit />;
    case 3:
      return <Z04PageYard />;
    case 4:
      return <Z05XRLab />;
    case 5:
      return <Z07ProjectDistrict heatmap={heatmap} />;
    case 6:
      return <Z08PaperHall />;
    case 7:
      return <Z11ToolboxMarket />;
    case 8:
      return <Z09TrophyPlaza />;
    case 9:
      return <Z10ClubStreet />;
    case 10:
      return <Z12LighthousePoint />;
    default:
      return (
        <>
          {props.map((prop) => (
            <GreyboxPropMesh key={prop.id} prop={prop} />
          ))}
        </>
      );
  }
}

function GreyboxZone({ zone, heatmap }: { zone: Zone; heatmap?: HeatmapSummary }) {
  const props = useMemo(() => buildZoneGreyboxProps(zone), [zone]);
  return (
    <group name={`zone-${zone.id}`}>
      <ZoneEnvironment zone={zone} props={props} heatmap={heatmap} />
      <ZoneBeatsRenderer zone={zone} />
    </group>
  );
}

function circularZoneDistance(a: number, b: number, total: number): number {
  const diff = Math.abs(a - b);
  return Math.min(diff, total - diff);
}

export function ZoneMount({ heatmap }: { heatmap?: HeatmapSummary }) {
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const mountedZones = useMemo(
    () => ZONES.filter((z) => circularZoneDistance(z.index, zoneIndex, ZONES.length) <= 2),
    [zoneIndex],
  );

  return (
    <group>
      {mountedZones.map((zone) => (
        <GreyboxZone key={zone.id} zone={zone} heatmap={heatmap} />
      ))}
    </group>
  );
}
