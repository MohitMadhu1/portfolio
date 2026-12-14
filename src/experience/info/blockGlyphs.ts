/**
 * Custom 4 wide x 5 tall modular block alphabet (Section 16.2).
 * Each glyph uses 1-cell-thick strokes with distinctive corner notches.
 */

export const GLYPH_WIDTH = 4;
export const GLYPH_HEIGHT = 5;

const GLYPHS: Record<string, string[]> = {
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  C: ['.##.', '#...', '#...', '#...', '.##.'],
  D: ['###.', '#..#', '#..#', '#..#', '###.'],
  E: ['####', '#...', '###.', '#...', '####'],
  F: ['####', '#...', '###.', '#...', '#...'],
  G: ['.##.', '#...', '#.##', '#..#', '.##.'],
  H: ['#..#', '#..#', '####', '#..#', '#..#'],
  I: ['###.', '.#..', '.#..', '.#..', '###.'],
  J: ['..##', '...#', '...#', '#..#', '.##.'],
  K: ['#..#', '#.#.', '##..', '#.#.', '#..#'],
  L: ['#...', '#...', '#...', '#...', '####'],
  M: ['#..#', '####', '#..#', '#..#', '#..#'],
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  P: ['###.', '#..#', '###.', '#...', '#...'],
  Q: ['.##.', '#..#', '#..#', '#.##', '.###'],
  R: ['###.', '#..#', '###.', '#.#.', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  T: ['####', '.#..', '.#..', '.#..', '.#..'],
  U: ['#..#', '#..#', '#..#', '#..#', '.##.'],
  V: ['#..#', '#..#', '#..#', '.##.', '.##.'],
  W: ['#..#', '#..#', '#.##', '####', '#..#'],
  X: ['#..#', '.##.', '.##.', '.##.', '#..#'],
  Y: ['#..#', '.##.', '.#..', '.#..', '.#..'],
  Z: ['####', '..#.', '.#..', '#...', '####'],
  '0': ['.##.', '#.##', '##.#', '#..#', '.##.'],
  '1': ['.#..', '##..', '.#..', '.#..', '###.'],
  '2': ['###.', '...#', '.##.', '#...', '####'],
  '3': ['###.', '...#', '.##.', '...#', '###.'],
  '4': ['#..#', '#..#', '####', '...#', '...#'],
  '5': ['####', '#...', '###.', '...#', '###.'],
  '6': ['.##.', '#...', '###.', '#..#', '.##.'],
  '7': ['####', '...#', '..#.', '.#..', '.#..'],
  '8': ['.##.', '#..#', '.##.', '#..#', '.##.'],
  '9': ['.##.', '#..#', '.###', '...#', '.##.'],
  '.': ['....', '....', '....', '....', '.#..'],
  ',': ['....', '....', '....', '.#..', '#...'],
  '+': ['....', '.#..', '###.', '.#..', '....'],
  '-': ['....', '....', '####', '....', '....'],
  '%': ['#..#', '..#.', '.#..', '#..#', '....'],
  '<': ['..#.', '.#..', '#...', '.#..', '..#.'],
  '>': ['.#..', '..#.', '...#', '..#.', '.#..'],
  '→': ['....', '..#.', '####', '..#.', '....'],
  '&': ['.#..', '#.#.', '.#..', '#.#.', '.#.#'],
  '·': ['....', '....', '.#..', '....', '....'],
  '!': ['.#..', '.#..', '.#..', '....', '.#..'],
  "'": ['.#..', '.#..', '....', '....', '....'],
  ':': ['....', '.#..', '....', '.#..', '....'],
  '/': ['...#', '..#.', '.#..', '#...', '....'],
};

export type BlockCell = {
  x: number;
  y: number;
  rowIndex: number;
  order: number;
};

/**
 * Generates centered cell coordinates (in grid units) for multi-line block text.
 * Letter spacing = 1 cell, word spacing = 2 cells (Section 16.2).
 */
export function layoutBlockText(lines: string[]): {
  cells: BlockCell[];
  widthCells: number;
  heightCells: number;
} {
  const cells: BlockCell[] = [];
  const lineGap = 2;
  const totalRows = lines.length * GLYPH_HEIGHT + Math.max(0, lines.length - 1) * lineGap;
  let maxLineWidth = 0;
  let order = 0;

  const lineWidths = lines.map((line) => {
    const upper = line.toUpperCase();
    let w = 0;
    for (let i = 0; i < upper.length; i += 1) {
      const ch = upper[i];
      if (ch === ' ') {
        w += 2;
      } else {
        w += GLYPH_WIDTH;
        if (i < upper.length - 1 && upper[i + 1] !== ' ') w += 1;
      }
    }
    maxLineWidth = Math.max(maxLineWidth, w);
    return w;
  });

  lines.forEach((line, lineIdx) => {
    const upper = line.toUpperCase();
    const lw = lineWidths[lineIdx];
    let cursorX = -lw / 2 + 0.5;
    const baseY = totalRows / 2 - lineIdx * (GLYPH_HEIGHT + lineGap) - 0.5;

    for (let i = 0; i < upper.length; i += 1) {
      const ch = upper[i];
      if (ch === ' ') {
        cursorX += 2;
        continue;
      }
      const grid = GLYPHS[ch] ?? GLYPHS['.'];
      for (let r = 0; r < GLYPH_HEIGHT; r += 1) {
        const rowStr = grid[r];
        for (let c = 0; c < GLYPH_WIDTH; c += 1) {
          if (rowStr[c] === '#') {
            cells.push({
              x: cursorX + c,
              y: baseY - r,
              rowIndex: lineIdx,
              order: order++,
            });
          }
        }
      }
      cursorX += GLYPH_WIDTH + (i < upper.length - 1 && upper[i + 1] !== ' ' ? 1 : 0);
    }
  });

  return { cells, widthCells: maxLineWidth, heightCells: totalRows };
}
