// What GitHub said about one year, kept as a file. A year that is over is read
// from its file and never asked for again, so the review and the charts of the
// past do not change when a repository is renamed or deleted later.

import type { Config } from "./config.ts";
import type { Activity, Issue, PullRequest, Repo, YearTotals } from "./github.ts";
import { isHidden, releasesOf } from "./repos.ts";

export interface RepoSummary {
  name: string;
  nameWithOwner: string;
  url: string;
  owner: string;
  description: string | null;
  language: string | null;
  isArchived: boolean;
  createdAt: string;
}

export interface ReleaseSummary {
  tagName: string;
  url: string;
  publishedAt: string;
  repo: Pick<RepoSummary, "name" | "nameWithOwner" | "url" | "owner">;
}

export interface Snapshot {
  year: number;
  /** Taken once the year was settled: it will not be taken again. */
  final: boolean;
  /** Contributions of the year. The private ones are only ever a count. */
  totals: { public: number; private: number };
  /** Public activity, per repository. */
  activity: Activity[];
  /** Pull requests merged in repositories of others, newest first. */
  merged: PullRequest[];
  /**
   * Issues filed in public repositories of others, newest first. Missing from a
   * snapshot taken before they were kept.
   */
  filed?: Issue[];
  /** Public repositories created in the year, oldest first. */
  created: RepoSummary[];
  /** Releases published in the year, oldest first. */
  released: ReleaseSummary[];
  /**
   * The count of every day, from January 1, public and private together. Only
   * kept when private contributions are shown: GitHub does not split it.
   */
  days?: number[];
}

export interface YearData {
  year: number;
  final: boolean;
  totals: Pick<YearTotals, "public" | "private">;
  days?: number[];
  activity: Activity[];
  merged: PullRequest[];
  filed: Issue[];
  /** Every public repository, archived ones too: they are history as well. */
  repos: Repo[];
}

const summary = (repo: Repo): RepoSummary => ({
  name: repo.name,
  nameWithOwner: repo.nameWithOwner,
  url: repo.url,
  owner: repo.owner,
  description: repo.description,
  language: repo.language,
  isArchived: repo.isArchived,
  createdAt: repo.createdAt,
});

/** Reduces what was fetched to what is worth keeping about the year. */
export function takeSnapshot(config: Config, data: YearData): Snapshot {
  const inYear = (iso: string) => iso.startsWith(`${data.year}-`);
  const history = data.repos.filter((repo) => !isHidden(repo, config));
  return {
    year: data.year,
    final: data.final,
    totals: { public: data.totals.public, private: data.totals.private },
    activity: data.activity,
    merged: data.merged,
    filed: data.filed,
    created: history
      .filter((repo) => inYear(repo.createdAt))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(summary),
    released: releasesOf(history, config.reviews.prereleases)
      .filter((rel) => inYear(rel.publishedAt))
      .reverse()
      .map(({ tagName, url, publishedAt, repo }) => {
        const { name, nameWithOwner, url: repoUrl, owner } = repo;
        return {
          tagName,
          url,
          publishedAt,
          repo: { name, nameWithOwner, url: repoUrl, owner },
        };
      }),
    ...(config.privateContributions && data.days?.length ? { days: data.days } : {}),
  };
}

/** Whether the year left any trace: an empty one gets no review. */
export function isEmpty(snapshot: Snapshot): boolean {
  const { totals, activity, merged, created, released, filed = [] } = snapshot;
  const lists = activity.length + merged.length + filed.length + created.length + released.length;
  return lists === 0 && totals.public + totals.private === 0;
}

/** How long after its end a year is still taken again. */
const SETTLES_AFTER_DAYS = 14;

/**
 * Whether what GitHub says about a year can be kept for good. Commits of its
 * last days count for it only once they are pushed, and that can be later.
 */
export function isSettled(year: number, now: Date): boolean {
  return now.getTime() >= Date.UTC(year + 1, 0, 1 + SETTLES_AFTER_DAYS);
}

/**
 * The years to ask GitHub about: the ones without a snapshot, and the ones
 * whose snapshot was taken before the year was settled.
 */
export function yearsToFetch(options: {
  first: number;
  thisYear: number;
  snapshots: Map<number, Snapshot>;
  refresh?: number[] | "all";
}): number[] {
  const years: number[] = [];
  for (let year = options.first; year <= options.thisYear; year++) {
    const asked = options.refresh === "all" || options.refresh?.includes(year);
    if (asked || !options.snapshots.get(year)?.final) years.push(year);
  }
  return years;
}

/**
 * The snapshots taken before the days were kept. Only the days are asked for
 * again: the rest of a year that is over stays as it was written.
 */
export function yearsWithoutDays(config: Config, snapshots: Iterable<Snapshot>): number[] {
  if (!config.privateContributions) return [];
  return [...snapshots].filter((s) => !s.days?.length).map((s) => s.year);
}

/** The snapshots taken before the issues were kept: only the issues are asked for again. */
export const yearsWithoutIssues = (snapshots: Iterable<Snapshot>): number[] =>
  [...snapshots].filter((s) => !s.filed).map((s) => s.year);

export function parseSnapshot(text: string, file: string): Snapshot {
  const value = JSON.parse(text) as Partial<Snapshot>;
  const lists = [value.activity, value.merged, value.created, value.released];
  if (typeof value.year !== "number" || !value.totals || !lists.every(Array.isArray)) {
    throw new Error(`${file} is not a snapshot: take it again with --refresh`);
  }
  return value as Snapshot;
}

/** As JSON, with the days of the year on one line. */
export const serializeSnapshot = (snapshot: Snapshot) =>
  `${JSON.stringify(snapshot, null, 2).replace(/\[\s+((?:\d+,\s+)*\d+)\s+\]/g, (_, list: string) => `[${list.replace(/\s+/g, " ")}]`)}\n`;
