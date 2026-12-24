import { expect, test } from 'vitest';
import { weeklySuggestions } from '../lib/workbook/xlsx/weekly-suggestions.ts';

test('weekly focus counts repeated sessions, goals prefer progression to raw difficulty', () => {
  const weeks = weeklySuggestions(4);
  const a = { part: 1, group: 'Pull', stage: 1, difficulty: 4, sets: 3, amount: 5, weight: 0, prescription: 'Pull-up' };
  const b = { ...a, group: 'Balance', difficulty: 8, sets: 5, prescription: 'Handstand' };
  for (const week of [1, 2, 3]) {
    weeks.exercise(week, b);
    for (let i = 0; i < 2; i++) weeks.exercise(week, { ...a, weight: week === 1 ? 0 : 6 });
    weeks.session(week, 10);
    weeks.session(week, 12);
  }
  weeks.session(4, 17);
  const summary = weeks.summaries("'Daily'!", 9);
  expect(summary.map(s => s.minutes)).toEqual([22, 22, 22, 17]);
  expect(summary.map(s => s.focus)).toEqual(['Pull', 'Pull', 'Pull', undefined]);
  expect(summary.map(s => s.goal)).toEqual(['Handstand', 'Pull-up', 'Handstand', undefined]);
});
