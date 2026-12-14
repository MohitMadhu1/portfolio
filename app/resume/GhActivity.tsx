import { Fragment } from 'react';
import type { HeatmapDay, HeatmapSummary } from '@/content/githubHeatmap';

/** The résumé's GitHub section: one summary line, then a year of contribution squares like a GitHub profile. */
const GREENS = ['#ebe8df', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
const DAY_LABELS = ['', 'Mon', '', 'Wed', '', 'Fri', ''];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A month name above the first week that starts in that month. */
function monthLabel(weeks: HeatmapDay[][], wIdx: number): string {
  const first = weeks[wIdx]?.[0];
  if (!first) return '';
  const m = Number(first.date.slice(5, 7)) - 1;
  const prev = weeks[wIdx - 1]?.[0];
  if (prev && Number(prev.date.slice(5, 7)) - 1 === m) return '';
  return MONTHS[m] ?? '';
}

function stats(weeks: HeatmapDay[][]) {
  const days = weeks.flat();
  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longestStreak = Math.max(longestStreak, run);
  }
  return {
    total: days.reduce((n, d) => n + d.count, 0),
    activeDays: days.filter((d) => d.count > 0).length,
    longestStreak,
    busiest: days.reduce((m, d) => Math.max(m, d.count), 0),
  };
}

function Grid({ weeks, colors, label }: { weeks: HeatmapDay[][]; colors: string[]; label: string }) {
  return (
    <div
      className="gh-grid"
      style={{ gridTemplateColumns: `26px repeat(${weeks.length}, minmax(0, 1fr))` }}
      aria-label={label}
    >
      <span />
      {weeks.map((_, wIdx) => (
        <span key={`m${wIdx}`} className="gh-month">
          {monthLabel(weeks, wIdx)}
        </span>
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((dIdx) => (
        <Fragment key={`r${dIdx}`}>
          <span className="gh-day">{DAY_LABELS[dIdx]}</span>
          {weeks.map((week, wIdx) => {
            const day = week[dIdx];
            return day ? (
              <span
                key={`${wIdx}-${dIdx}`}
                className="gh-cell"
                title={`${day.count} contributions on ${day.date}`}
                style={{ background: colors[day.level] }}
              />
            ) : (
              <span key={`${wIdx}-${dIdx}`} />
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

function Legend({ colors }: { colors: string[] }) {
  return (
    <div className="gh-legend">
      <span>Less</span>
      {colors.map((c) => (
        <span key={c} className="gh-cell gh-cell--key" style={{ background: c }} />
      ))}
      <span>More</span>
    </div>
  );
}

export function GhActivity({ heatmap }: { heatmap: HeatmapSummary }) {
  const weeks = heatmap.weeks;
  const st = stats(weeks);
  const items: [number, string][] = [
    [st.total, 'contributions in the last year'],
    [st.activeDays, 'active days'],
    [st.longestStreak, 'day longest streak'],
    [st.busiest, 'on the busiest day'],
  ];

  return (
    <section className="resume-section">
      <h2>GitHub Activity</h2>
      <p className="gh-line">
        {items.map(([n, t], k) => (
          <span key={t}>
            {k ? <i aria-hidden> · </i> : null}
            <b>{n}</b> {t}
          </span>
        ))}
      </p>
      <Grid weeks={weeks} colors={GREENS} label={`GitHub contribution heatmap: ${st.total} contributions in the last year`} />
      <Legend colors={GREENS} />
    </section>
  );
}
