import { type Config, DEFAULTS, merge } from "../src/config.ts";
import type {
  Activity,
  Issue,
  PullRequest,
  Release,
  Repo,
} from "../src/github.ts";
import { type Snapshot, takeSnapshot, type YearData } from "../src/snapshot.ts";

export const NOW = new Date("2026-12-07T12:00:00Z");

export function config(over: object = {}): Config {
  return merge(merge(DEFAULTS, { user: "octo", orgs: ["acme"] }), over);
}

export function repo(name: string, over: Partial<Repo> = {}): Repo {
  const owner = over.owner ?? "octo";
  return {
    name,
    nameWithOwner: `${owner}/${name}`,
    url: `https://github.com/${owner}/${name}`,
    description: `About ${name}`,
    isArchived: false,
    stargazerCount: 0,
    pushedAt: "2026-12-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    owner,
    language: "TypeScript",
    languageColor: "#3178c6",
    topics: [],
    releases: [],
    ...over,
  };
}

export function release(
  tagName: string,
  publishedAt: string,
  over: Partial<Release> = {},
) {
  return {
    tagName,
    url: `https://example.test/releases/${tagName}`,
    publishedAt,
    isPrerelease: false,
    isDraft: false,
    ...over,
  };
}

export function pr(
  repoName: string,
  number: number,
  mergedAt: string,
  over: { title?: string; stars?: number } = {},
): PullRequest {
  return {
    title: over.title ?? `Fix ${number}`,
    url: `https://github.com/${repoName}/pull/${number}`,
    mergedAt,
    repository: {
      nameWithOwner: repoName,
      url: `https://github.com/${repoName}`,
      isPrivate: false,
      stargazerCount: over.stars ?? 100,
      owner: {
        avatarUrl: `https://avatars.example.test/${repoName.split("/")[0]}?s=80&v=4`,
      },
    },
  };
}

export function issue(
  repoName: string,
  number: number,
  createdAt: string,
  over: { title?: string; stars?: number; completed?: boolean } = {},
): Issue {
  const { repository } = pr(repoName, number, createdAt, over);
  return {
    title: over.title ?? `Bug ${number}`,
    url: `https://github.com/${repoName}/issues/${number}`,
    createdAt,
    completed: over.completed ?? false,
    repository,
  };
}

export function activity(
  nameWithOwner: string,
  over: Partial<Activity> = {},
): Activity {
  return {
    repo: { nameWithOwner, url: `https://github.com/${nameWithOwner}` },
    commits: 0,
    prs: 0,
    issues: 0,
    reviews: 0,
    ...over,
  };
}

/** The snapshot of a year, taken from whatever the test gives of it. */
export function snapshot(
  year: number,
  over: Partial<Omit<YearData, "year" | "totals">> & {
    public?: number;
    private?: number;
  } = {},
  options: object = {},
): Snapshot {
  const { public: open = 0, private: hidden = 0, ...data } = over;
  return takeSnapshot(config(options), {
    year,
    final: false,
    totals: { public: open, private: hidden },
    activity: [],
    filed: [],
    merged: [],
    repos: [],
    ...data,
  });
}

/** What a card is in a page: two pictures, of which the window shows one. */
export function shown(
  file: string,
  alt: string,
  wide: number,
  href?: string,
): string {
  const empty = 'srcset="assets/gap.svg" width="0"';
  const themed = (width: string, text: string) =>
    `<source media="(prefers-color-scheme: dark)" srcset="${file}-dark.svg" width="${width}"><img src="${file}-light.svg" width="${width}" alt="${text}">`;
  const both = `<picture><source media="not all and (min-width: ${wide}px)" ${empty}>${themed("49.55%", "")}</picture><picture><source media="(min-width: ${wide}px)" ${empty}>${themed("100%", alt)}</picture>`;
  return href ? `<a href="${href}">${both}</a>` : both;
}

/** Cards as the lines of a page: two to a row, with nothing but a comment between them. */
export function rows(cards: string[], wide: number): string[] {
  const space = `<picture><source media="(min-width: ${wide}px)" srcset="assets/gap.svg" width="0.8%"><img src="assets/gap.svg" width="0" alt=""></picture>`;
  const last = cards.length - 1;
  return [
    "<p>",
    ...cards.map(
      (card, i) =>
        `${i > 0 ? "-->" : ""}${card}${i % 2 === 0 && i < last ? space : ""}${i < last ? "<!--" : ""}`,
    ),
    "</p>",
  ];
}
