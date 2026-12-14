'use client';

import { useMemo } from 'react';
import type { Zone } from '@/content/zones';
import { Landmark } from './Landmark';
import { ToolGarden } from './ToolGarden';
import { LANDMARKS_BY_ZONE, landmarkSide } from './reveal';

/**
 * A zone's CV items, as landmarks along the road. The street carries no text of its own:
 * names and dates live in the zone header, and each item's words open in its card.
 */
export function ZoneBeatsRenderer({ zone, skipIds = [] }: { zone: Zone; skipIds?: string[] }) {
  const items = useMemo(() => {
    const skip = new Set(skipIds);
    return LANDMARKS_BY_ZONE[zone.index]
      .filter((l) => !skip.has(l.id))
      .map((l) => ({ l, side: landmarkSide(l), accent: l.cards[0].accent ?? zone.palette.accent }));
  }, [zone, skipIds]);

  return (
    <group>
      {items.map(({ l, side, accent }) => (
        <Landmark key={l.id} zoneId={zone.id} id={l.id} s={l.s} reach={l.reach} kind={l.kind} side={side} accent={accent} />
      ))}
      {zone.id === 'toolbox-market' ? <ToolGarden items={items} /> : null}
    </group>
  );
}
