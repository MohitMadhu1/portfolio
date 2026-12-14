import { describe, expect, it } from 'vitest';
import { PLANET_CIRCUMFERENCE, PLANET_RADIUS, ZONES } from '@/content/zones';
import {
  detentAtS,
  stepCriticallyDampedSpring,
  speedStateFor,
  touchDeltaToSDelta,
  wheelDeltaToSDelta,
  strideAtS,
  GAP_STRIDE,
} from '@/experience/input/progressPhysics';
import { READ_STOPS, nextReadStopS, phaseFor, prevReadStopS } from '@/experience/info/reveal';
import { planetDirectionAt, roadOffsetAtS } from '@/experience/world/placement';

describe('Section 5 planet placement math', () => {
  it('places s=0 at the north pole (0, 1, 0) when lateral=0', () => {
    const dir = planetDirectionAt(0, 0);
    expect(dir.x).toBeCloseTo(0, 6);
    expect(dir.y).toBeCloseTo(1, 6);
    expect(dir.z).toBeCloseTo(0, 6);
  });

  it('places s ahead in -Z direction around the sphere', () => {
    const quarterLap = (Math.PI / 2) * PLANET_RADIUS;
    const dir = planetDirectionAt(quarterLap, 0);
    expect(dir.y).toBeCloseTo(0, 5);
    expect(dir.z).toBeCloseTo(-1, 5);
  });

  it('keeps road wiggle within ±0.8 m lateral and ±0.4 m elevation and 0 at boundaries', () => {
    const startOffset = roadOffsetAtS(ZONES[0].startS);
    expect(startOffset.lateral).toBeCloseTo(0, 6);
    expect(startOffset.elevation).toBeCloseTo(0, 6);

    for (let s = 0; s <= PLANET_CIRCUMFERENCE; s += 1.5) {
      const o = roadOffsetAtS(s);
      expect(Math.abs(o.lateral)).toBeLessThanOrEqual(0.8001);
      expect(Math.abs(o.elevation)).toBeLessThanOrEqual(0.4001);
      expect(Math.abs(o.rollRad)).toBeLessThanOrEqual(0.027);
    }
  });
});

describe('Section 6 input mapping and spring physics', () => {
  it('maps mouse wheel deltas with 100 px = 1.9 m outside detents', () => {
    const farFromStop = 0.2; // first read stop in Zone 1 is u=0.18 (~3.02 m)
    const g = strideAtS(farFromStop); // gap glide: faster away from stops
    expect(detentAtS(farFromStop)).toBeCloseTo(g, 5);
    expect(wheelDeltaToSDelta(0, 100, 0, farFromStop)).toBeCloseTo(1.35 * g, 5);
    expect(wheelDeltaToSDelta(0, 500, 0, farFromStop)).toBeCloseTo(120 * 0.0135 * g, 5);
  });

  it('glides through gaps but walks normally at every stop', () => {
    for (const st of READ_STOPS) expect(strideAtS(st.s)).toBe(1);
    const gaps = READ_STOPS.slice(1).map((b, i) => [READ_STOPS[i].s, b.s]).filter(([a, b]) => b - a > 20);
    expect(gaps.length).toBeGreaterThan(0);
    for (const [a, b] of gaps) expect(strideAtS((a + b) / 2)).toBe(GAP_STRIDE);
  });

  it('applies 0.4 reading detent within ±1.2 m of a read stop', () => {
    const firstStop = READ_STOPS[0];
    expect(detentAtS(firstStop.s)).toBe(0.4);
    expect(wheelDeltaToSDelta(0, 100, 0, firstStop.s)).toBeCloseTo(1.35 * 0.4, 5);
    expect(touchDeltaToSDelta(0, -100, firstStop.s)).toBeCloseTo(3.4 * 0.4, 5);
  });

  it('converges critically damped spring without overshoot', () => {
    let val = 0;
    let vel = 0;
    const target = 10;
    for (let i = 0; i < 120; i += 1) {
      const next = stepCriticallyDampedSpring(val, target, vel, 1 / 60);
      val = next.value;
      vel = next.velocity;
      expect(val).toBeLessThanOrEqual(target + 1e-6);
    }
    expect(val).toBeCloseTo(target, 2);
  });

  it('navigates cleanly between read stops via PageUp/PageDown helpers', () => {
    const first = READ_STOPS[0].s;
    const second = READ_STOPS[1].s;
    expect(nextReadStopS(0)).toBeCloseTo(first, 5);
    expect(nextReadStopS(first)).toBeCloseTo(second, 5);
    expect(prevReadStopS(second)).toBeCloseTo(first, 5);
  });

  it('maps speed thresholds to exact locomotion states', () => {
    expect(speedStateFor(0.05)).toBe('idle');
    expect(speedStateFor(1.5)).toBe('walk');
    expect(speedStateFor(3.0)).toBe('jog');
    expect(speedStateFor(6.0)).toBe('run');
    expect(speedStateFor(11.0)).toBe('zoom');
  });
});

describe('Section 9.9 reveal grammar', () => {
  it('transitions through dormant → rise → present → read → behind strictly by s', () => {
    expect(phaseFor(30, 0).phase).toBe('dormant');
    expect(phaseFor(12, 0).phase).toBe('rise');
    expect(phaseFor(8, 0).phase).toBe('present');
    expect(phaseFor(2, 0).phase).toBe('read');
    expect(phaseFor(-5, 0).phase).toBe('behind');
  });
});
