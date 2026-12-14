import { describe, expect, it } from 'vitest';
import { CV } from '@/content/cv';
import { ALL_BEATS } from '@/experience/info/reveal';
import { layoutBlockText } from '@/experience/info/blockGlyphs';

describe('M3 Info System & Block Alphabet', () => {
  it('lays out multi-line block titles with non-empty cube coordinates', () => {
    const layout = layoutBlockText(['MOHIT', 'JIGNESH MADHU']);
    expect(layout.cells.length).toBeGreaterThan(50);
    expect(layout.widthCells).toBeGreaterThan(20);
    expect(layout.heightCells).toBe(12); // 5 + 2 gap + 5
  });

  it('registers beats across all 11 zones including Section 27 additions', () => {
    const ids = new Set(ALL_BEATS.map((b) => b.id));
    expect(ids.has('z01.title')).toBe(true);
    expect(ids.has('z01.now')).toBe(true);
    expect(ids.has('z01.location')).toBe(true);
    expect(ids.has('z07.commit-garden')).toBe(true);
    expect(ids.has('z07a.demo')).toBe(true);
    expect(ids.has('z07b.demo')).toBe(true);
    expect(ids.has('z07c.auc')).toBe(true);
    expect(ids.has('z07d.repo')).toBe(true);
    expect(ids.has('z12.outro')).toBe(true);
  });

  it('never leaks MockBase or 1590 in any world beat text', () => {
    const allText = ALL_BEATS.flatMap((b) => b.beat.text ?? []).join(' ');
    expect(allText).toMatch(/MockBack/i);
    expect(allText).toContain('1,650');
    expect(allText).toContain(CV.identity.phone);
    expect(allText).not.toMatch(/MockBase/i);
    expect(allText).not.toContain('1,590');
  });
});
