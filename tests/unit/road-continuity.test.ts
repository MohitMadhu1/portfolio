import { describe, expect, it } from 'vitest';
import { ZONES } from '@/content/zones';
import { roadOffsetAtS } from '@/experience/world/placement';

// The road's bend and tilt must not jump where one area meets the next,
// or the camera snaps and the street at the bottom of the screen jerks.
describe('road across area boundaries', () => {
  for (const z of ZONES.slice(1)) {
    it(`is smooth into ${z.id}`, () => {
      const a = roadOffsetAtS(z.startS - 0.01);
      const b = roadOffsetAtS(z.startS + 0.01);
      expect(Math.abs(a.lateral - b.lateral)).toBeLessThan(0.002);
      expect(Math.abs(a.rollRad - b.rollRad)).toBeLessThan(0.001);
    });
    it(`does not bend at the edge into ${z.id}`, () => {
      // second difference of the offset ~ the road's bend; it must be ~0 on both sides of the edge
      const h = 0.25;
      const bend = (s: number) => (roadOffsetAtS(s + h).lateral - 2 * roadOffsetAtS(s).lateral + roadOffsetAtS(s - h).lateral) / (h * h);
      expect(Math.abs(bend(z.startS - h))).toBeLessThan(0.004);
      expect(Math.abs(bend(z.startS + h))).toBeLessThan(0.004);
    });
  }
});

// Objects beside the road must face along it everywhere, including the far side of the planet,
// where the old shortest-turn orientation spun buildings sideways onto the sidewalk.
describe('roadside orientation', () => {
  it('keeps -Z pointing down the road all the way round', async () => {
    const { PLANET_CIRCUMFERENCE } = await import('@/content/zones');
    const { planetDirectionAt, planetQuaternionAt } = await import('@/experience/world/placement');
    const { Vector3 } = await import('three');
    for (const f of [0.1, 0.45, 0.5, 0.52, 0.55, 0.9]) {
      for (const lat of [-6.4, 0, 6.4]) {
        const s = f * PLANET_CIRCUMFERENCE;
        const fwd = planetDirectionAt(s + 0.01, lat).sub(planetDirectionAt(s, lat)).normalize();
        const z = new Vector3(0, 0, -1).applyQuaternion(planetQuaternionAt(s, lat));
        expect(z.dot(fwd)).toBeGreaterThan(0.999);
      }
    }
  });
});
