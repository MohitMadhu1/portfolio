import { CV } from './cv';

export type HeatmapDay = {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
};

export type HeatmapSummary = {
  /** Contributions inside the window shown (the last WINDOW_WEEKS weeks), not the whole year. */
  totalContributions: number;
  weeks: HeatmapDay[][]; // WINDOW_WEEKS weeks x 7 days, oldest first
  /** Where the numbers came from. 'unavailable' means GitHub could not be reached: show nothing. */
  source: 'github-api' | 'github-page' | 'unavailable';
};

/** About four months of weeks. */
export const WINDOW_WEEKS = 18;
/** A full year, as on a GitHub profile (the web résumé shows this). */
export const YEAR_WEEKS = 53;

const DAY_RE = /data-date="(\d{4}-\d{2}-\d{2})" id="(contribution-day-component-\d+-\d+)" data-level="(\d)"/g;
const TIP_RE = /for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]*)<\/tool-tip>/g;

const UNAVAILABLE: HeatmapSummary = { totalContributions: 0, weeks: [], source: 'unavailable' };

function toLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

/** Real days, oldest first, cut to the last WINDOW_WEEKS weeks (each week runs Sunday to Saturday). */
export function summarize(
  days: { date: string; count: number }[],
  source: HeatmapSummary['source'],
  windowWeeks = WINDOW_WEEKS,
): HeatmapSummary {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const weeks: HeatmapDay[][] = [];
  for (const d of sorted) {
    const weekday = new Date(`${d.date}T00:00:00Z`).getUTCDay();
    if (weekday === 0 || weeks.length === 0) weeks.push([]);
    weeks[weeks.length - 1].push({ date: d.date, count: d.count, level: toLevel(d.count) });
  }
  const recent = weeks.slice(-windowWeeks);
  const totalContributions = recent.flat().reduce((n, d) => n + d.count, 0);
  return recent.length ? { totalContributions, weeks: recent, source } : UNAVAILABLE;
}

/** Reads GitHub's public contribution calendar (the same one on the profile page). No token needed. */
export function parseContributionPage(html: string): { date: string; count: number }[] {
  const tips = new Map<string, string>();
  for (const m of html.matchAll(TIP_RE)) tips.set(m[1], m[2]);
  const days: { date: string; count: number }[] = [];
  for (const m of html.matchAll(DAY_RE)) {
    const n = /^(\d+) contribution/.exec(tips.get(m[2]) ?? '');
    days.push({ date: m[1], count: n ? Number(n[1]) : 0 });
  }
  return days;
}

async function fromGraphQL(token: string, windowWeeks: number): Promise<HeatmapSummary | null> {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'walk-the-planet-portfolio',
    },
    body: JSON.stringify({
      query: `query($login:String!) {
        user(login:$login) {
          contributionsCollection {
            contributionCalendar {
              weeks { contributionDays { date contributionCount } }
            }
          }
        }
      }`,
      variables: { login: CV.identity.githubUser },
    }),
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as {
    data?: {
      user?: {
        contributionsCollection?: {
          contributionCalendar?: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] };
        };
      };
    };
  };
  const weeks = json.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!weeks?.length) return null;
  const days = weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
  return summarize(days, 'github-api', windowWeeks);
}

async function fromPublicPage(windowWeeks: number): Promise<HeatmapSummary | null> {
  const res = await fetch(`https://github.com/users/${CV.identity.githubUser}/contributions`, {
    headers: { 'User-Agent': 'walk-the-planet-portfolio' },
    next: { revalidate: 86400 },
  });
  if (!res.ok) return null;
  const days = parseContributionPage(await res.text());
  return days.length ? summarize(days, 'github-page', windowWeeks) : null;
}

/**
 * Mohit's real GitHub activity for the last `windowWeeks` weeks (~4 months by default), refreshed daily on the server.
 * Uses the GraphQL API when GITHUB_TOKEN is set, else the public contribution calendar.
 * If neither answers, it returns 'unavailable' and the site hides the grid: it never makes numbers up.
 */
export async function getGitHubHeatmap(windowWeeks = WINDOW_WEEKS): Promise<HeatmapSummary> {
  try {
    const token = process.env.GITHUB_TOKEN;
    return (token ? await fromGraphQL(token, windowWeeks) : null) ?? (await fromPublicPage(windowWeeks)) ?? UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}
