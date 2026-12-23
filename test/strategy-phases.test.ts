import { expect, test } from 'vitest';
import { phaseWeeks } from '../lib/workbook/xlsx/strategy-phases.ts';

test('phases cover each week exactly once and allocate extra weeks from the start', () => {
  for (let count = 1; count <= 6; count++) {
    for (let weeks = count; weeks <= 52; weeks++) {
      const blocks = phaseWeeks(weeks, count);
      expect(blocks).toHaveLength(count);
      const lengths = blocks.map(({ start, end }) => end - start + 1);
      expect(lengths).toEqual(lengths.slice().sort((a, b) => b - a));
      expect(Math.max(...lengths) - Math.min(...lengths)).toBeLessThanOrEqual(1);
      expect(blocks.flatMap(({ start, end }) => Array.from({length: end - start + 1}, (_, i) => start + i)))
        .toEqual(Array.from({length: weeks}, (_, i) => i + 1));
    }
  }
});

test.each([NaN, 0, -1, 2, 3.5])('rejects invalid duration %s for three phases', weeks => {
  expect(() => phaseWeeks(weeks, 3)).toThrow(/I3/);
});
