// Every image the README shows: which cards there are, what each one says, and
// the files they are written to.

import type { ActivityCard, Config } from "../config.ts";
import { DAY_CARDS } from "../config.ts";
import { attr, slug } from "../format.ts";
import type { Issue, PullRequest, Repo, RepoRef } from "../github.ts";
import {
  filedBy,
  issueGroups,
  mergedBy,
  recentRepos,
  repoLabel,
  upstreamGroups,
  visible,
} from "../repos.ts";
import type { Snapshot } from "../snapshot.ts";
import {
  type ChartData,
  chartSnapshots,
  chartYears,
  commitsIn,
  type CommitTimes,
  languageMix,
  lastDays,
  records,
  repoSpans,
  repoYears,
  snapshotOf,
  topRepos,
  versus,
  weekdayTotals,
  weeklyCommits,
  yearStats,
} from "../stats.ts";
import {
  dialCard,
  type Drawn,
  heatmapCard,
  historyCard,
  languagesCard,
  recordsCard,
  reposCard,
  rhythmCard,
  skylineCard,
  spansCard,
  streakCard,
  treemapCard,
  versusCard,
  yearCard,
} from "./activity.tsx";
import { renderCard } from "./frame.tsx";
import { repoCard, upstreamCard } from "./rows.tsx";
import { THEMES } from "./theme.ts";

export interface CardData extends ChartData {
  /** Pull requests merged elsewhere within `sections.contributions.sinceDays`. */
  merged: PullRequest[];
  /** Issues filed elsewhere within `sections.issues.sinceDays`. */
  filed?: Issue[];
  /** Avatars as data URIs, by their address. */
  avatars?: Record<string, string>;
  /** When this year's public commits were made, for the sparklines of the repositories. */
  commits?: CommitTimes;
}

// Two cards and the space between them fit the README column of a profile page,
// which is about 846px wide. On a narrower page they stack.
const WIDTH = 400;
export const SIZES = {
  activity: { width: WIDTH, height: 208 },
  repo: { width: WIDTH, height: 106 },
  upstream: { width: WIDTH, height: 72 },
};

/** The rings of the dial card: one more and the number in its middle would not fit. */
export const DIAL_RINGS = 7;

/** A card with a place in the README: its file, and where it links to. */
export interface Placed extends Drawn {
  /** The path of its files, less `-light.svg` and `-dark.svg`. */
  file: string;
  width: number;
  height: number;
  href?: string;
}

function draw(
  card: ActivityCard,
  config: Config,
  data: CardData,
  now: Date,
): Drawn | null {
  const year = now.getUTCFullYear();
  const snapshot = snapshotOf(data, year);
  const days = snapshot.days ?? [];
  const withPrivate = config.privateContributions;
  switch (card) {
    case "year":
      return yearCard(yearStats(data, year), withPrivate);
    case "history":
      return historyCard(
        chartYears(config, data.snapshots),
        withPrivate,
        config.sections.activity.table,
      );
    case "heatmap": {
      const years = chartSnapshots(config, data.snapshots);
      return heatmapCard(
        years.map((s) => ({ year: s.year, days: s.days ?? [] })),
        now,
      );
    }
    case "skyline":
      return skylineCard(year, days, now);
    case "rhythm":
      return rhythmCard(year, weekdayTotals(year, days));
    case "records":
      return recordsCard(year, records(year, days, now));
    case "repos":
      return reposCard(year, topRepos(config, snapshot, 6));
    case "languages":
      return languagesCard(year, languageMix(data, snapshot, 4));
    case "spans":
      return spansCard(year, repoSpans(data, snapshot, now));
    case "versus":
      return versusCard(versus(data, now));
    case "treemap":
      return treemapCard(year, topRepos(config, snapshot, Infinity));
    case "streak":
      return streakCard(lastDays(data, now, 30));
    case "dial": {
      // As many rings as can be told apart, and the other repositories as one number.
      const rings = repoYears(config, data, snapshot, now, DIAL_RINGS);
      const committed = snapshot.activity.filter((a) => a.commits > 0);
      const total = yearStats(data, year).commits;
      return dialCard(year, rings, total, {
        repos: committed.length - rings.length,
        commits: total - rings.reduce((sum, repo) => sum + repo.commits, 0),
      });
    }
  }
}

/** The cards of the activity section that have something to show, in the order given. */
export function activityCards(
  config: Config,
  data: CardData,
  now: Date,
  cards: readonly ActivityCard[] = config.sections.activity.cards,
  dir = "assets",
): { placed: Placed[]; warnings: string[] } {
  const placed: Placed[] = [];
  const warnings: string[] = [];
  for (const card of new Set(cards)) {
    if (DAY_CARDS.includes(card) && !config.privateContributions) {
      warnings.push(
        `the "${card}" card is drawn from the count of each day, which GitHub gives with private contributions in it: it needs privateContributions`,
      );
      continue;
    }
    const drawn = draw(card, config, data, now);
    if (drawn)
      placed.push({ ...drawn, ...SIZES.activity, file: `${dir}/${card}` });
  }
  return { placed, warnings };
}

export function recentCards(
  config: Config,
  data: CardData,
  now: Date,
): Placed[] {
  const year = now.getUTCFullYear();
  const activity = snapshotOf(data, year).activity;
  return recentRepos(data.repos, config).map((repo) => {
    const commits = activity.find(
      (a) =>
        a.repo.nameWithOwner.toLowerCase() === repo.nameWithOwner.toLowerCase(),
    );
    const times = commitsIn(data.commits ?? {}, year, repo.nameWithOwner);
    const drawn = repoCard(repo, {
      label: repoLabel(repo, config.user),
      show: config.sections.recent.show,
      commits: commits?.commits ?? 0,
      weeks: times.length ? weeklyCommits(times, year) : undefined,
      year,
      now,
    });
    return {
      ...drawn,
      ...SIZES.repo,
      file: repoFile("assets/recent", repo),
      href: repo.url,
    };
  });
}

/**
 * The card of a repository is named after it, not after its place: when the
 * order changes, only the page does. No owner has two hyphens in a row.
 */
const repoFile = (dir: string, repo: Pick<RepoRef, "nameWithOwner">) =>
  `${dir}/${repo.nameWithOwner.toLowerCase().replace("/", "--")}`;

export function upstreamCards(config: Config, data: CardData): Placed[] {
  return upstreamGroups(data.merged, config).map(({ repo, prs }) => {
    const drawn = upstreamCard(repo, prs, {
      avatar: data.avatars?.[repo.owner.avatarUrl],
    });
    // The card leads to the pull requests themselves.
    const href = mergedBy(repo, config.user);
    return {
      ...drawn,
      ...SIZES.upstream,
      file: repoFile("assets/upstream", repo),
      href,
    };
  });
}

export function issueCards(config: Config, data: CardData): Placed[] {
  return issueGroups(data.filed ?? [], config).map(({ repo, issues }) => {
    const avatar = data.avatars?.[repo.owner.avatarUrl];
    const drawn = upstreamCard(repo, issues, { avatar, kind: "filed" });
    // The card leads to the issues themselves.
    const href = filedBy(repo, config.user);
    return {
      ...drawn,
      ...SIZES.upstream,
      file: repoFile("assets/issues", repo),
      href,
    };
  });
}

/** Under this many days with a contribution, a review leaves out the cards drawn from the days. */
export const QUIET_YEAR = 7;

/** The cards of a yearly review. Their files are named from where the review is. */
export interface ReviewCards {
  /** The year in numbers and charts. */
  activity: Placed[];
  /** A card per repository created in the year, or none when they are a list. */
  created: Placed[];
  warnings: string[];
}

/** When a year is looked at from: now while it runs, its last moment once it is over. */
export const seenFrom = (year: number, now: Date) =>
  year < now.getUTCFullYear() ? new Date(Date.UTC(year + 1, 0, 1) - 1) : now;

export function reviewCards(
  config: Config,
  data: ChartData,
  snapshot: Snapshot,
  now: Date,
): ReviewCards {
  const { year } = snapshot;
  const at = seenFrom(year, now);
  const dir = `assets/${year}`;
  // A chart of how the days went needs days to chart: a year with a handful of
  // contributions gets its numbers and no more.
  const active = snapshot.days?.filter((count) => count > 0).length;
  const quiet = active !== undefined && active < QUIET_YEAR;
  const cards = config.reviews.cards.filter(
    (card) => !quiet || !DAY_CARDS.includes(card),
  );
  // What was known as the year ended: nothing of the years after it, and no
  // table under the chart of the years, whose numbers it then says itself.
  const then = {
    ...data,
    snapshots: data.snapshots.filter((s) => s.year <= year),
    merged: [],
  };
  const alone = {
    ...config,
    sections: {
      ...config.sections,
      activity: { ...config.sections.activity, table: false },
    },
  };
  const { placed, warnings } = activityCards(alone, then, at, cards, dir);
  if (config.reviews.style !== "images")
    return { activity: placed, created: [], warnings };

  // A snapshot keeps the language of a repository and not its colour.
  const colours = new Map(
    data.repos.flatMap((r) =>
      r.language && r.languageColor ? [[r.language, r.languageColor]] : [],
    ),
  );
  const created = snapshot.created.map((repo) => {
    const active = snapshot.activity.find(
      (a) =>
        a.repo.nameWithOwner.toLowerCase() === repo.nameWithOwner.toLowerCase(),
    );
    const drawn = repoCard(
      {
        ...repo,
        languageColor: (repo.language && colours.get(repo.language)) || null,
        stargazerCount: 0,
        pushedAt: repo.createdAt,
      },
      {
        label: repoLabel(repo, config.user),
        show: ["description", "language", "created", "archived"],
        commits: active?.commits ?? 0,
        year,
        now: at,
      },
    );
    return {
      ...drawn,
      ...SIZES.repo,
      file: repoFile(dir, repo),
      href: repo.url,
    };
  });
  return { activity: placed, created, warnings };
}

/**
 * The cards of the running year's review that the README draws the same, at
 * the README's files: copies would change with it every day. A year that is
 * over keeps its own, as the README moves on. `root` leads from the reviews to
 * the README. `own` are the cards the review still draws.
 */
export function shareCards(
  cards: Placed[],
  snapshot: Pick<Snapshot, "final">,
  assets: Map<string, string>,
  root: string,
): { cards: Placed[]; own: Placed[] } {
  const own: Placed[] = [];
  const shown = cards.map((card) => {
    const file = `assets/${card.file.slice(card.file.lastIndexOf("/") + 1)}`;
    const same =
      !snapshot.final &&
      renderBoth(card).every(
        ([path, svg]) =>
          assets.get(file + path.slice(card.file.length)) === svg,
      );
    if (same) return { ...card, file: `${root}/${file}` };
    own.push(card);
    return card;
  });
  return { cards: shown, own };
}

// Two cards to a row where the window is wide, one where it is narrow, and in
// both cases from one edge of the page to the other. Markdown on GitHub has no
// styles to do that with, so it is done with what a <picture> can do: a
// <source> gives the image its width, and its `media` says when.
//
// A card is two pictures, one for each case, and the one that is not wanted
// shows an empty image of no width. One picture with four sources, wide or not
// and dark or light, would be simpler, and would break: for a reader who has
// fixed a theme, GitHub rewrites the `media` of every source that names a colour
// scheme to always or never, and what it said about the width would be lost.
// So no source here says both.

/** The window widths from which a page has two cards to a row. */
export const WIDE = {
  /** The profile page, where the README has a column beside it. */
  readme: 1100,
  /** The page of a file, which has the window to itself. */
  review: 768,
};

/** An empty image: the space between two cards, and what a hidden card shows. */
export const GAP = "assets/gap.svg";
export const gapImage = () =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"/>\n';

// Two cards and the space between them: a little under the whole, so that
// rounding never sends the second card to the next line.
const HALF = "49.55%";
const BETWEEN = "0.8%";

const hiddenWhen = (media: string) =>
  `<source media="${media}" srcset="${GAP}" width="0">`;

/**
 * The card as a page shows it: half the page wide from `wide` up, the whole of
 * it under, and in the theme of the page. Only the second picture carries the
 * text of the card, so that it is read once.
 */
export function picture(card: Placed, wide: number): string {
  const themed = (width: string, alt: string) =>
    `<source media="(prefers-color-scheme: dark)" srcset="${card.file}-dark.svg" width="${width}"><img src="${card.file}-light.svg" width="${width}" alt="${alt}">`;
  const two = `<picture>${hiddenWhen(`not all and (min-width: ${wide}px)`)}${themed(HALF, "")}</picture>`;
  const one = `<picture>${hiddenWhen(`(min-width: ${wide}px)`)}${themed("100%", attr(card.label))}</picture>`;
  return card.href
    ? `<a href="${attr(card.href)}">${two}${one}</a>`
    : two + one;
}

const between = (wide: number) =>
  `<picture><source media="(min-width: ${wide}px)" srcset="${GAP}" width="${BETWEEN}"><img src="${GAP}" width="0" alt=""></picture>`;

/**
 * Cards in rows of two, a card to a line of the file. A space between two
 * images would be as wide as the font makes it, so there is none: each line
 * ends inside a comment, which takes the line break with it.
 */
export function gallery(cards: Placed[], wide: number): string[] {
  if (!cards.length) return [];
  const last = cards.length - 1;
  const lines = cards.map((card, i) => {
    const gap = i % 2 === 0 && i < last ? between(wide) : "";
    return `${i > 0 ? "-->" : ""}${picture(card, wide)}${gap}${i < last ? "<!--" : ""}`;
  });
  return ["<p>", ...lines, "</p>"];
}

export function languageDot(color: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><circle cx="6" cy="6" r="5" fill="${attr(color)}"/></svg>\n`;
}

/** An empty dot, for a repository without one in a column of dots. */
export const NO_DOT = "assets/no-language.svg";

export const noDot = () =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"/>\n';

/** Where the dot of a language lives, or null for a language without a colour. */
export function languageDotPath(
  repo: Pick<Repo, "language" | "languageColor">,
): string | null {
  if (!repo.language || !repo.languageColor) return null;
  const name = slug(repo.language);
  return name ? `assets/lang/${name}.svg` : null;
}

/** Both files of a card. */
export function renderBoth(card: Placed): [string, string][] {
  return THEMES.map((theme) => [
    `${card.file}-${theme.name}.svg`,
    renderCard(card.node, {
      className: card.name,
      width: card.width,
      height: card.height,
      theme,
      label: card.label,
    }),
  ]);
}

/** Every image the README refers to, by path. */
export function buildAssets(
  config: Config,
  data: CardData,
  now: Date,
): Map<string, string> {
  const { activity, recent, contributions, issues } = config.sections;
  const cards: Placed[] = [];
  if (activity.enabled) cards.push(...activityCards(config, data, now).placed);
  if (recent.enabled && recent.style === "images")
    cards.push(...recentCards(config, data, now));
  if (contributions.enabled && contributions.style === "images") {
    cards.push(...upstreamCards(config, data));
  }
  if (issues.enabled && issues.style === "images")
    cards.push(...issueCards(config, data));
  const assets = new Map<string, string>(cards.flatMap(renderBoth));
  if (cards.length) assets.set(GAP, gapImage());
  for (const repo of visible(data.repos, {
    ...config,
    exclude: { ...config.exclude, archived: false },
  })) {
    const path = languageDotPath(repo);
    if (path && repo.languageColor)
      assets.set(path, languageDot(repo.languageColor));
    else assets.set(NO_DOT, noDot());
  }
  return assets;
}
