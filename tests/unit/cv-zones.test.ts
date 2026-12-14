import { describe, expect, it } from 'vitest';
import { CV } from '@/content/cv';
import { PLANET_CIRCUMFERENCE, ZONES, zoneAtS } from '@/content/zones';

describe('CV content source of truth', () => {
  it('uses final verified corrections (MockBack, 1,650) and updated project order', () => {
    const serialized = JSON.stringify(CV);
    expect(serialized).toContain('MockBack');
    expect(serialized).toContain('1,650');
    expect(serialized).not.toContain('MockBase');
    expect(serialized).not.toContain('1,590');

    expect(CV.projects.map((p) => p.id)).toEqual(['antiraging', 'mockback', 'gnn', 'billbhai']);
    expect(CV.projects[2].repo).toBeUndefined();
    expect(CV.projects[2].demo).toBeUndefined();
    expect(CV.projects[3].repo).toBe('https://github.com/IIIT-Sricity-FSD-2024-2028/44_BillBhai');
    expect(CV.projects[3].demo).toBeUndefined();
  });

  it('includes phone number and core contact profiles', () => {
    expect(CV.identity.phone).toBe('+91 9316012928');
    expect(CV.identity.email).toBe('mohitmadhu29@gmail.com');
    expect(CV.identity.github).toBe('https://github.com/MohitMadhu1');
    expect(CV.identity.leetcode).toBe('https://leetcode.com/u/Mohit_Madhu/');
  });
});

describe('Zones layout', () => {
  it('covers 0 to 360 degrees contiguously across 11 zones', () => {
    expect(ZONES).toHaveLength(11);
    expect(ZONES[0].arcStartDeg).toBe(0);
    expect(ZONES[ZONES.length - 1].arcEndDeg).toBe(360);

    for (let i = 1; i < ZONES.length; i += 1) {
      expect(ZONES[i].arcStartDeg).toBe(ZONES[i - 1].arcEndDeg);
    }

    const totalLength = ZONES.reduce((acc, z) => acc + z.lengthS, 0);
    expect(totalLength).toBeCloseTo(PLANET_CIRCUMFERENCE, 5);
  });

  it('maps distances along the road to the right zone and local progress', () => {
    expect(zoneAtS(0).zone.id).toBe('hello-street');
    expect(zoneAtS(0).u).toBe(0);
    expect(zoneAtS(PLANET_CIRCUMFERENCE).zone.id).toBe('lighthouse-point');
    expect(zoneAtS(PLANET_CIRCUMFERENCE).u).toBeCloseTo(1, 5);
  });
});
