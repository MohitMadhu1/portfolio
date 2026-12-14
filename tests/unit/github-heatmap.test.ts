import { describe, expect, it } from 'vitest';
import { WINDOW_WEEKS, parseContributionPage, summarize } from '@/content/githubHeatmap';

// The activity grid must only ever show real days from GitHub, cut to about four months.
describe('GitHub activity', () => {
  it('reads counts from the public contribution calendar', () => {
    const html = `
      <td data-date="2026-12-06" id="contribution-day-component-0-50" data-level="2"></td>
      <td data-date="2026-12-07" id="contribution-day-component-1-50" data-level="0"></td>
      <tool-tip for="contribution-day-component-0-50" popover="manual">4 contributions on December 6th.</tool-tip>
      <tool-tip for="contribution-day-component-1-50" popover="manual">No contributions on December 7th.</tool-tip>`;
    expect(parseContributionPage(html)).toEqual([
      { date: '2026-12-06', count: 4 },
      { date: '2026-12-07', count: 0 },
    ]);
  });

  it('keeps only the last weeks and totals just those', () => {
    const days = Array.from({ length: 365 }, (_, i) => {
      const d = new Date(Date.UTC(2025, 11, 14 + i));
      return { date: d.toISOString().slice(0, 10), count: 1 };
    });
    const sum = summarize(days, 'github-page');
    expect(sum.weeks.length).toBe(WINDOW_WEEKS);
    expect(sum.totalContributions).toBe(sum.weeks.flat().length);
    expect(sum.weeks.at(-1)?.at(-1)?.date).toBe(days.at(-1)?.date);
  });

  it('says unavailable rather than inventing numbers', () => {
    expect(summarize([], 'github-page').source).toBe('unavailable');
  });
});
