import { describe, expect, it } from 'vitest';
import { ZONES } from '@/content/zones';
import { CHARM_DEFS } from '@/experience/character/Charms';
import { computeLookAtAngles } from '@/experience/character/LookAt';
import { resolveLocomotionState } from '@/experience/character/useLocomotion';

describe('M4 Character systems', () => {
  it('computes clamped look-at angles toward nearby info objects', () => {
    const firstSignS = ZONES[0].startS + 0.45 * ZONES[0].lengthS;
    const look = computeLookAtAngles(firstSignS - 2, false);
    expect(Math.abs(look.yawRad)).toBeLessThanOrEqual((50 * Math.PI) / 180 + 1e-6);
    expect(Math.abs(look.pitchRad)).toBeLessThanOrEqual((20 * Math.PI) / 180 + 1e-6);
  });

  it('switches locomotion states cleanly by speed and idle time', () => {
    expect(resolveLocomotionState({ s: 0, v: 0, idleSeconds: 1, inAir: false }).clip).toBe(
      'idle_breathe',
    );
    expect(resolveLocomotionState({ s: 0, v: 0, idleSeconds: 5, inAir: false }).clip).toBe(
      'idle_fidget',
    );
    expect(resolveLocomotionState({ s: 0, v: 0, idleSeconds: 11, inAir: false }).clip).toBe(
      'sit_laptop_loop',
    );
    expect(resolveLocomotionState({ s: 0, v: 1.8, idleSeconds: 0, inAir: false }).clip).toBe(
      'walk',
    );
    expect(resolveLocomotionState({ s: 0, v: 3.5, idleSeconds: 0, inAir: false }).clip).toBe('jog');
    expect(resolveLocomotionState({ s: 0, v: 6.0, idleSeconds: 0, inAir: false }).clip).toBe('run');
    expect(resolveLocomotionState({ s: 0, v: 10.0, idleSeconds: 0, inAir: false }).clip).toBe(
      'run_cartoon',
    );
    expect(resolveLocomotionState({ s: 0, v: 2.0, idleSeconds: 0, inAir: true }).clip).toBe(
      'jump_air',
    );
  });

  it('defines all 14 backpack charms in increasing road order', () => {
    expect(CHARM_DEFS).toHaveLength(14);
    for (let i = 1; i < CHARM_DEFS.length; i += 1) {
      expect(CHARM_DEFS[i].unlockS).toBeGreaterThan(CHARM_DEFS[i - 1].unlockS);
    }
  });
});
