// The numbers behind the cards, worked out from the snapshots. Nothing here
// draws: a card asks for its numbers and lays them out.

import type { Config } from "./config.ts";
import { number, plural } from "./format.ts";
import type { Repo, YearTotals } from "./github.ts";
import { isHidden } from "./repos.ts";
import type { Snapshot } from "./snapshot.ts";

export interface ChartData {
  /** Every public repository. */
  repos: Repo[];
  /** One per year, oldest first. */
  snapshots: Snapshot[];
}

/** The headline numbers of one year. */
export interface YearStats {
  year: number;
  public: number;
  private: number;
  total: number;
  commits: number;
  prs: number;
  newRepos: number;
  mergedUpstream: number;
}

const emptyYear = (year: number): Snapshot => ({
  year,
  final: false,
  totals: { public: 0, private: 0 },
  activity: [],
  merged: [],
  created: [],
  released: [],
});

export const snapshotOf = (data: ChartData, year: number): Snapshot =>
  data.snapshots.find((s) => s.year === year) ?? emptyYear(year);

/** The headline numbers of a year, from its snapshot. */
export function yearStats(data: ChartData, year: number): YearStats {
  const snapshot = snapshotOf(data, year);
  const sum = (kind: "commits" | "prs") =>
    snapshot.activity.reduce((n, a) => n + a[kind], 0);
  return {
    year,
    public: snapshot.totals.public,
    private: snapshot.totals.private,
    total: snapshot.totals.public + snapshot.totals.private,
    commits: sum("commits"),
    prs: sum("prs"),
    newRepos: snapshot.created.length,
    mergedUpstream: snapshot.merged.length,
  };
}

export const yearTotals = (snapshots: Snapshot[]): YearTotals[] =>
  snapshots
    .map((s) => ({ year: s.year, ...s.totals }))
    .sort((a, b) => a.year - b.year);

/** The last `sections.activity.years` snapshots, or all of them. */
export function chartSnapshots(
  config: Config,
  snapshots: Snapshot[],
): Snapshot[] {
  const { years } = config.sections.activity;
  const sorted = snapshots.toSorted((a, b) => a.year - b.year);
  return years > 0 ? sorted.slice(-years) : sorted;
}

/** The years the history card shows. */
export const chartYears = (
  config: Config,
  snapshots: Snapshot[],
): YearTotals[] => yearTotals(chartSnapshots(config, snapshots));

export function yearLabel(stats: YearStats, withPrivate: boolean): string {
  const split = withPrivate
    ? `: ${number(stats.public)} public and ${number(stats.private)} private`
    : "";
  const parts = [
    plural(stats.commits, "public commit"),
    plural(stats.prs, "public pull request"),
    plural(stats.newRepos, "new repository", "new repositories"),
    `${plural(stats.mergedUpstream, "pull request")} merged upstream`,
  ];
  return `${plural(stats.total, "contribution")} in ${stats.year}${split}. ${parts.join(", ")}.`;
}

/**
 * What the chart of the years says. With a table under it the numbers are there,
 * and without one they are here: nowhere else could they be read.
 */
export function historyLabel(
  totals: YearTotals[],
  withPrivate: boolean,
  table = true,
): string {
  const first = totals[0];
  const last = totals.at(-1);
  if (!first || !last) return "Contributions by year.";
  const range = `Contributions by year, ${first.year} to ${last.year}`;
  const split = (t: YearTotals) =>
    withPrivate && t.public + t.private > 0
      ? `, ${number(t.public)} of them public`
      : "";
  if (table) {
    return `${range}. ${number(last.public + last.private)} in ${last.year}${split(last)}. The numbers of every year are in the table below.`;
  }
  const years = totals.map(
    (t) => `${number(t.public + t.private)} in ${t.year}${split(t)}`,
  );
  return `${range}: ${years.join("; ")}.`;
}

/** Round steps from zero to a little over the largest value: 0, 5,000, 10,000, 15,000. */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough,
  );
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

const DAY = 86400000;

/** The date of a day of the year, counted from 0. */
export const dayDate = (year: number, index: number) =>
  new Date(Date.UTC(year, 0, index + 1));

/** How many days of the year have begun: all of them once it is over. */
export function elapsedDays(year: number, length: number, now: Date): number {
  const since = Math.floor((now.getTime() - Date.UTC(year, 0, 1)) / DAY) + 1;
  return Math.max(0, Math.min(length, since));
}

/** The days added up seven at a time from January 1: 53 sums, the last one short. */
export function weekly(days: number[]): number[] {
  const weeks: number[] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7).reduce((sum, n) => sum + n, 0));
  }
  return weeks;
}

/** Where each of the five shades of a heatmap starts, for a week. */
export const WEEK_STEPS = [1, 10, 30, 100, 300];

export interface Records {
  /** The days with at least one contribution, and the days there have been. */
  active: number;
  elapsed: number;
  best: { count: number; date: Date } | null;
  /** The longest run of days in a row with a contribution. */
  streak: { length: number; from: Date; to: Date } | null;
  week: { count: number; from: Date } | null;
}

export function records(year: number, days: number[], now: Date): Records {
  const elapsed = elapsedDays(year, days.length, now);
  const past = days.slice(0, elapsed);
  let best = -1;
  let run = 0;
  let streak = { length: 0, end: -1 };
  past.forEach((count, i) => {
    if (count > 0 && count > (past[best] ?? 0)) best = i;
    run = count > 0 ? run + 1 : 0;
    if (run > streak.length) streak = { length: run, end: i };
  });
  const weeks = weekly(past);
  const top = weeks.reduce(
    (at, sum, i) => (sum > (weeks[at] ?? 0) ? i : at),
    -1,
  );
  return {
    active: past.filter((count) => count > 0).length,
    elapsed,
    best:
      best < 0 ? null : { count: past[best] ?? 0, date: dayDate(year, best) },
    streak: streak.length
      ? {
          length: streak.length,
          from: dayDate(year, streak.end - streak.length + 1),
          to: dayDate(year, streak.end),
        }
      : null,
    week:
      top < 0 ? null : { count: weeks[top] ?? 0, from: dayDate(year, top * 7) },
  };
}

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** The contributions of each day of the week, Monday first. */
export function weekdayTotals(year: number, days: number[]): number[] {
  const totals = WEEKDAYS.map(() => 0);
  days.forEach((count, i) => {
    const day = (dayDate(year, i).getUTCDay() + 6) % 7;
    totals[day] = (totals[day] ?? 0) + count;
  });
  return totals;
}

const sameRepo = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const nameOf = (nameWithOwner: string) =>
  nameWithOwner.split("/")[1] ?? nameWithOwner;

/** A repository of the user by its name alone, any other with its owner. */
export const shortName = (nameWithOwner: string, user: string) =>
  sameRepo(nameWithOwner.split("/")[0] ?? "", user)
    ? nameOf(nameWithOwner)
    : nameWithOwner;

export interface RepoCommits {
  label: string;
  url: string;
  commits: number;
}

/** Where the public commits of the year went, most first. */
export function topRepos(
  config: Config,
  snapshot: Snapshot,
  limit: number,
): RepoCommits[] {
  return snapshot.activity
    .filter((a) => a.commits > 0)
    .filter((a) => {
      const { nameWithOwner } = a.repo;
      return !isHidden({ name: nameOf(nameWithOwner), nameWithOwner }, config);
    })
    .sort((a, b) => b.commits - a.commits)
    .slice(0, limit)
    .map((a) => ({
      label: shortName(a.repo.nameWithOwner, config.user),
      url: a.repo.url,
      commits: a.commits,
    }));
}

export interface RepoYear extends RepoCommits {
  /**
   * Its days in the year, from 0: from the day it was created, or the first of
   * the year, to its latest push. Null for a repository that is someone else's.
   */
  span: { from: number; to: number } | null;
}

/** The repositories with the most public commits of the year, and when each was worked on. */
export function repoYears(
  config: Config,
  data: ChartData,
  snapshot: Snapshot,
  now: Date,
  limit: number,
): RepoYear[] {
  const { year } = snapshot;
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const last = Math.max(0, elapsedDays(year, length, now) - 1);
  const day = (iso: string) =>
    Math.floor((Date.parse(iso) - Date.UTC(year, 0, 1)) / DAY);
  return topRepos(config, snapshot, limit).map((repo) => {
    const live = data.repos.find((r) => sameRepo(r.url, repo.url));
    if (!live) return { ...repo, span: null };
    const from = Math.min(last, Math.max(0, day(live.createdAt)));
    return {
      ...repo,
      span: { from, to: Math.max(from, Math.min(last, day(live.pushedAt))) },
    };
  });
}

export interface LanguageShare {
  name: string;
  /** GitHub's colour of the language, or null for the rest taken together. */
  color: string | null;
  commits: number;
}

/**
 * The public commits of the year by the main language of their repository.
 * Past `limit` languages, under one commit in a hundred, and for repositories
 * whose language is not known, the commits go under "Other".
 */
export function languageMix(
  data: ChartData,
  snapshot: Snapshot,
  limit: number,
): LanguageShare[] {
  const byName = new Map<string, LanguageShare>();
  let other = 0;
  for (const { repo, commits } of snapshot.activity) {
    const found = data.repos.find((r) =>
      sameRepo(r.nameWithOwner, repo.nameWithOwner),
    );
    if (!found?.language || !found.languageColor) {
      other += commits;
      continue;
    }
    const share = byName.get(found.language) ?? {
      name: found.language,
      color: found.languageColor,
      commits: 0,
    };
    share.commits += commits;
    byName.set(found.language, share);
  }
  const all = snapshot.activity.reduce((sum, a) => sum + a.commits, 0);
  const sorted = [...byName.values()].sort((a, b) => b.commits - a.commits);
  const kept = sorted.filter((s) => s.commits * 100 >= all).slice(0, limit);
  other += sorted
    .filter((s) => !kept.includes(s))
    .reduce((sum, s) => sum + s.commits, 0);
  return other > 0
    ? [...kept, { name: "Other", color: null, commits: other }]
    : kept;
}

export interface Span {
  name: string;
  /** Days of the year, from 0: when it was created, and its last push in the year. */
  from: number;
  to: number;
}

/** The repositories created in the year, each from its first day to its latest push. */
export function repoSpans(
  data: ChartData,
  snapshot: Snapshot,
  now: Date,
): Span[] {
  const { year } = snapshot;
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const last = elapsedDays(year, length, now) - 1;
  const day = (iso: string) =>
    Math.floor((Date.parse(iso) - Date.UTC(year, 0, 1)) / DAY);
  return snapshot.created.flatMap((created) => {
    const live = data.repos.find((r) =>
      sameRepo(r.nameWithOwner, created.nameWithOwner),
    );
    if (!live) return [];
    const from = Math.max(0, day(created.createdAt));
    return [
      {
        name: created.name,
        from,
        to: Math.max(from, Math.min(last, day(live.pushedAt))),
      },
    ];
  });
}

/** Where each of the five shades starts, for a day. */
export const DAY_STEPS = [1, 5, 15, 40, 100];

export interface RecentDays {
  /** The first of the days. */
  from: Date;
  /** A count per day, oldest first, the last one today. */
  values: number[];
}

/** The last `count` days up to today, reaching into last year when this one is young. */
export function lastDays(
  data: ChartData,
  now: Date,
  count: number,
): RecentDays | null {
  const year = now.getUTCFullYear();
  const days = snapshotOf(data, year).days ?? [];
  const current = days.slice(0, elapsedDays(year, days.length, now));
  if (!current.length) return null;
  const values = [...(snapshotOf(data, year - 1).days ?? []), ...current].slice(
    -count,
  );
  const today = Date.UTC(year, now.getUTCMonth(), now.getUTCDate());
  return { from: new Date(today - (values.length - 1) * DAY), values };
}

export interface Compared {
  label: string;
  value: number;
  previous: number;
}

export interface Versus {
  year: number;
  /** The day last year that this year is compared up to. */
  upTo: Date;
  stats: Compared[];
}

/**
 * This year so far against last year by the same day: a year that is not over
 * can only be set against as much of the one before.
 */
export function versus(data: ChartData, now: Date): Versus | null {
  const year = now.getUTCFullYear();
  const current = snapshotOf(data, year);
  const before = data.snapshots.find((s) => s.year === year - 1);
  if (!before?.days?.length || !current.days?.length) return null;
  const elapsed = elapsedDays(year, current.days.length, now);
  const sum = (days: number[]) =>
    days.slice(0, elapsed).reduce((total, n) => total + n, 0);
  const active = (days: number[]) =>
    days.slice(0, elapsed).filter((n) => n > 0).length;
  // The same day a year earlier, to its end.
  const cutoff = Date.UTC(year - 1, now.getUTCMonth(), now.getUTCDate() + 1);
  const by = <T>(list: T[], when: (item: T) => string) =>
    list.filter((item) => Date.parse(when(item)) < cutoff).length;
  return {
    year,
    upTo: new Date(cutoff - DAY),
    stats: [
      {
        label: "Contributions",
        value: sum(current.days),
        previous: sum(before.days),
      },
      {
        label: "Active days",
        value: active(current.days),
        previous: active(before.days),
      },
      {
        label: "New repos",
        value: current.created.length,
        previous: by(before.created, (repo) => repo.createdAt),
      },
      {
        label: "Merged upstream",
        value: current.merged.length,
        previous: by(before.merged, (pr) => pr.mergedAt),
      },
    ],
  };
}

/** When the user's public commits were made, as ISO times in UTC, per repository. */
export type CommitTimes = Record<string, string[]>;

/** The commit times of one year, every repository together or one alone. */
export function commitsIn(
  times: CommitTimes,
  year: number,
  nameWithOwner?: string,
): string[] {
  const all = nameWithOwner
    ? Object.entries(times).flatMap(([name, list]) =>
        sameRepo(name, nameWithOwner) ? list : [],
      )
    : Object.values(times).flat();
  return all.filter((time) => time.startsWith(`${year}-`));
}

/** Commits per week of a year, seven days at a time from January 1, as `weekly` counts them. */
export function weeklyCommits(times: string[], year: number): number[] {
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const weeks = Array.from({ length: Math.ceil(length / 7) }, () => 0);
  for (const time of times) {
    const week = Math.floor(
      (Date.parse(time) - Date.UTC(year, 0, 1)) / DAY / 7,
    );
    if (week in weeks) weeks[week] = (weeks[week] ?? 0) + 1;
  }
  return weeks;
}
