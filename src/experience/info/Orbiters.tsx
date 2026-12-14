'use client';

import { useMemo, useRef } from 'react';
import { Text } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ALL_BEATS } from '@/experience/info/reveal';
import { usePortfolioStore } from '@/experience/state/store';
import { roadOffsetAtS } from '@/experience/world/placement';
import { ZONES } from '@/content/zones';

const MAX_ORBITERS = 12;

export function Orbiters() {
  const itemRefs = useRef<(Group | null)[]>([]);
  const orbitAngleRef = useRef(0);

  const orbiterBeats = useMemo(() => ALL_BEATS.filter((b) => b.beat.type === 'orbiters'), []);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.05, rawDelta);
    const { s, v, reducedMotion } = usePortfolioStore.getState();
    orbitAngleRef.current += (0.6 + 0.15 * Math.abs(v)) * dt;

    // Find the most recently emitted orbiter beat whose active window covers s
    let activeBeat = null as (typeof orbiterBeats)[number] | null;
    for (let i = orbiterBeats.length - 1; i >= 0; i -= 1) {
      const b = orbiterBeats[i];
      if (s >= b.s - 1.0 && s <= b.s + 14.0) {
        activeBeat = b;
        break;
      }
    }

    const offset = roadOffsetAtS(s);
    const items = activeBeat?.beat.text?.slice(0, MAX_ORBITERS) ?? [];

    for (let i = 0; i < MAX_ORBITERS; i += 1) {
      const g = itemRefs.current[i];
      if (!g) continue;
      if (!activeBeat || i >= items.length) {
        g.visible = false;
        continue;
      }

      const progress = Math.max(0, Math.min(1, (s - (activeBeat.s - 1.0)) / 3.0));
      const dockT = Math.max(0, Math.min(1, (s - (activeBeat.s + 10.0)) / 3.5));
      const stagger = (i / Math.max(1, items.length)) * 0.45;
      const emitScale = Math.max(0.001, Math.min(1, (progress - stagger) / 0.55));

      const baseAngle =
        (i / Math.max(1, items.length)) * Math.PI * 2 + (reducedMotion ? 0 : orbitAngleRef.current);
      const radiusX = 1.35;
      const radiusZ = 1.15;
      const ox = Math.cos(baseAngle) * radiusX;
      const oz = Math.sin(baseAngle) * radiusZ;
      // Push front arc (+Z, between camera and character) down 0.4 m and out 0.3 m (Section 9.4)
      const frontBias = oz > 0 ? oz / radiusZ : 0;
      const oy = 1.25 - frontBias * 0.4 + Math.sin(orbitAngleRef.current * 2 + i) * 0.08;
      const finalZ = oz + frontBias * 0.3;

      // Dock flight out toward the roadside when dockT > 0
      const dockOffset = dockT * dockT * 4.5;
      g.visible = emitScale > 0.02 && dockT < 0.98;
      g.position.set(
        offset.lateral + ox + dockOffset,
        offset.elevation + oy + dockT * 0.6,
        finalZ - dockT * 2.0,
      );
      g.scale.setScalar(emitScale * (1 - dockT * 0.5));
    }
  });

  // Read reactive beat list only when s crosses zone/beat thresholds by subscribing to zoneIndex & active label
  const s = usePortfolioStore((state) => state.s);
  const zoneIndex = usePortfolioStore((state) => state.zoneIndex);
  const accent = ZONES[zoneIndex]?.palette.accent ?? '#FF5A1F';

  let activeItems: string[] = [];
  for (let i = orbiterBeats.length - 1; i >= 0; i -= 1) {
    const b = orbiterBeats[i];
    if (s >= b.s - 1.0 && s <= b.s + 14.0) {
      activeItems = (b.beat.text ?? []).slice(0, MAX_ORBITERS);
      break;
    }
  }

  return (
    <group>
      {Array.from({ length: MAX_ORBITERS }, (_, idx) => {
        const label = activeItems[idx] ?? '';
        return (
          <group
            key={idx}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            visible={false}
          >
            <mesh>
              <boxGeometry args={[0.52, 0.18, 0.34]} />
              <meshBasicMaterial color="#17161C" />
            </mesh>
            <mesh position={[0, 0.02, 0]}>
              <boxGeometry args={[0.46, 0.16, 0.28]} />
              <meshToonMaterial color="#F4F1E8" />
            </mesh>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[0.46, 0.05, 0.28]} />
              <meshBasicMaterial color={accent} />
            </mesh>
            {label ? (
              <Text
                position={[0, 0.11, 0]}
                rotation={[-Math.PI / 2.6, 0, 0]}
                fontSize={0.09}
                maxWidth={0.44}
                color="#17161C"
                anchorX="center"
                anchorY="middle"
                sdfGlyphSize={64}
              >
                {label}
              </Text>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}
