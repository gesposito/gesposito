import type { Config } from "./config.ts";
import { globToRegex } from "./format.ts";
import type {
  Activity,
  Issue,
  PullRequest,
  Release,
  Repo,
  RepoRef,
} from "./github.ts";

type Named = Pick<Repo, "name" | "nameWithOwner">;

/** A pattern with a slash is matched against owner/name, otherwise against the name. */
export function matches(repo: Named, pattern: string): boolean {
  return globToRegex(pattern).test(
    pattern.includes("/") ? repo.nameWithOwner : repo.name,
  );
}

/**
 * Never shown anywhere: the excluded ones, and the profile repository itself,
 * which every run pushes to and so would always be the most recent.
 */
export function isHidden(repo: Named, config: Config): boolean {
  return (
    repo.nameWithOwner.toLowerCase() ===
      `${config.user}/${config.user}`.toLowerCase() ||
    repo.name === ".github" ||
    config.exclude.repos.some((pattern) => matches(repo, pattern))
  );
}

/**
 * The repositories that are the user's own work: all of their own, and those of
 * an organization that they committed to or opened a pull request in, in any
 * year. An organization they only belong to has the work of others too.
 */
export function ownWork(
  repos: Repo[],
  user: string,
  activity: Iterable<Activity>,
): Repo[] {
  const worked = new Set<string>();
  for (const row of activity) {
    if (row.commits + row.prs > 0)
      worked.add(row.repo.nameWithOwner.toLowerCase());
  }
  return repos.filter(
    (repo) =>
      repo.owner.toLowerCase() === user.toLowerCase() ||
      worked.has(repo.nameWithOwner.toLowerCase()),
  );
}

/** What the README draws from: not hidden and, unless configured, not archived. */
export function visible(repos: Repo[], config: Config): Repo[] {
  return repos.filter(
    (r) => !isHidden(r, config) && !(config.exclude.archived && r.isArchived),
  );
}

/** The name alone for the user's own repositories, owner/name for the others. */
export function repoLabel(
  repo: Pick<Repo, "name" | "nameWithOwner" | "owner">,
  user: string,
) {
  return repo.owner.toLowerCase() === user.toLowerCase()
    ? repo.name
    : repo.nameWithOwner;
}

/** The repositories of the "recent" section: the latest pushed to, first. */
export function recentRepos(repos: Repo[], config: Config): Repo[] {
  return visible(repos, config)
    .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt))
    .slice(0, config.sections.recent.limit);
}

export type PublishedRelease = Release & { publishedAt: string; repo: Repo };

/** Published releases of the given repositories, newest first. */
export function releasesOf(
  repos: Repo[],
  prereleases: boolean,
): PublishedRelease[] {
  return repos
    .flatMap((repo) =>
      repo.releases
        .filter(
          (rel) =>
            rel.publishedAt &&
            !rel.isDraft &&
            (prereleases || !rel.isPrerelease),
        )
        .map((rel) => ({
          ...rel,
          publishedAt: rel.publishedAt as string,
          repo,
        })),
    )
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Groups by repository, keeping the order things arrive in. */
function grouped<T extends { repository: RepoRef }>(
  items: T[],
): { repo: RepoRef; items: T[] }[] {
  const groups = new Map<string, { repo: RepoRef; items: T[] }>();
  for (const item of items) {
    const group = groups.get(item.repository.nameWithOwner) ?? {
      repo: item.repository,
      items: [],
    };
    group.items.push(item);
    groups.set(item.repository.nameWithOwner, group);
  }
  return [...groups.values()];
}

/** Groups pull requests by repository, keeping the order they arrive in. */
export function byRepo(
  prs: PullRequest[],
): { repo: RepoRef; prs: PullRequest[] }[] {
  return grouped(prs).map(({ repo, items }) => ({ repo, prs: items }));
}

/** Leaves out the projects under `minStars`, or that `exclude` names. */
function worthShowing<T extends { repository: RepoRef }>(
  items: T[],
  { minStars, exclude }: { minStars: number; exclude: string[] },
): T[] {
  const name = (repo: RepoRef) =>
    repo.nameWithOwner.split("/")[1] ?? repo.nameWithOwner;
  return items.filter(
    ({ repository }) =>
      repository.stargazerCount >= minStars &&
      !exclude.some((pattern) =>
        matches(
          { name: name(repository), nameWithOwner: repository.nameWithOwner },
          pattern,
        ),
      ),
  );
}

/** The pull requests of the user that a project merged, as a search on GitHub. */
export const mergedBy = (repo: RepoRef, user: string) =>
  `${repo.url}/pulls?q=${encodeURIComponent(`is:pr is:merged author:${user}`)}`;

export interface Upstream {
  repo: RepoRef;
  /** Newest first. */
  prs: PullRequest[];
}

/** The projects of the "contributions" section, by their latest merged pull request: all of them when the limit is 0. */
export function upstreamGroups(
  merged: PullRequest[],
  config: Config,
): Upstream[] {
  const { limit } = config.sections.contributions;
  const groups = byRepo(worthShowing(merged, config.sections.contributions));
  return limit > 0 ? groups.slice(0, limit) : groups;
}

/** The issues of the user in a project, as a search on GitHub. */
export const filedBy = (repo: RepoRef, user: string) =>
  `${repo.url}/issues?q=${encodeURIComponent(`is:issue author:${user}`)}`;

export interface Filed {
  repo: RepoRef;
  /** Newest first. */
  issues: Issue[];
}

/** Groups issues by repository, keeping the order they arrive in. */
export function issuesByRepo(issues: Issue[]): Filed[] {
  return grouped(issues).map(({ repo, items }) => ({ repo, issues: items }));
}

/** The projects of the "issues" section, by their latest issue: all of them when the limit is 0. */
export function issueGroups(filed: Issue[], config: Config): Filed[] {
  const { limit } = config.sections.issues;
  const groups = issuesByRepo(worthShowing(filed, config.sections.issues));
  return limit > 0 ? groups.slice(0, limit) : groups;
}
