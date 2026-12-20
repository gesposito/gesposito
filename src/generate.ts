// Fills the marked sections of README.md, draws its images into assets/, and
// writes reviews/<year>.md, from GitHub data and from the snapshots of the
// years that are over. Options live in profile.config.json (see CONFIG.md).
//
//   bun generate                       this year from GitHub, the rest from snapshots
//   bun generate --year 2024           also rewrite that year's review
//   bun generate --all-years           rewrite every review
//   bun generate --refresh --year 2024 take that year's snapshot again
//   bun generate --refresh --all-years take every snapshot again
//
// Needs the gh CLI, authenticated (GH_TOKEN in CI).

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

import { Glob } from "bun";

import {
  buildAssets,
  GAP,
  gapImage,
  renderBoth,
  reviewCards,
  shareCards,
} from "./cards/index.ts";
import { needsCommitTimes, parseConfig } from "./config.ts";
import { daysBefore } from "./format.ts";
import {
  fetchActivity,
  fetchCommitTimes,
  fetchCreatedAt,
  fetchImages,
  fetchRepos,
  fetchTotals,
  fetchUserId,
  searchFiledIssues,
  searchMergedPRs,
  viewerLogin,
} from "./github.ts";
import { fillReadme } from "./readme.ts";
import { issueGroups, ownWork, upstreamGroups } from "./repos.ts";
import { renderReview, yearsToBuild } from "./review.ts";
import {
  parseSnapshot,
  serializeSnapshot,
  type Snapshot,
  takeSnapshot,
  yearsToFetch,
  yearsWithoutDays,
  yearsWithoutIssues,
} from "./snapshot.ts";

const SNAPSHOTS = "snapshots";

const root = resolve(import.meta.dir, "..");
const now = new Date();
const thisYear = now.getUTCFullYear();
const { values: flags } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    year: { type: "string" },
    "all-years": { type: "boolean", default: false },
    refresh: { type: "boolean", default: false },
  },
});
const only = flags.year ? Number(flags.year) : null;
if (flags.refresh && !only && !flags["all-years"]) {
  throw new Error("--refresh needs --year <year> or --all-years");
}

const configFile = Bun.file(join(root, "profile.config.json"));
const config = parseConfig(
  (await configFile.exists()) ? await configFile.json() : {},
);
config.user ||= Bun.env.GITHUB_REPOSITORY_OWNER ?? viewerLogin();

/** The files of a directory that are named after a year. */
async function yearFiles(
  dir: string,
  extension: string,
): Promise<Map<number, string>> {
  const files = new Map<number, string>();
  for (const file of existsSync(dir) ? readdirSync(dir) : []) {
    const year = new RegExp(`^(\\d{4})\\.${extension}$`).exec(file)?.[1];
    if (year) files.set(Number(year), await Bun.file(join(dir, file)).text());
  }
  return files;
}

const snapshots = new Map<number, Snapshot>();
for (const [year, text] of await yearFiles(join(root, SNAPSHOTS), "json")) {
  snapshots.set(year, parseSnapshot(text, `${SNAPSHOTS}/${year}.json`));
}

const owners = [config.user, ...config.orgs];

// The first year is known from the snapshots once they exist.
const first =
  config.reviews.since ??
  (snapshots.size
    ? Math.min(...snapshots.keys())
    : new Date(fetchCreatedAt(config.user)).getUTCFullYear());

const refresh = flags.refresh
  ? flags["all-years"]
    ? "all"
    : [only as number]
  : undefined;
const stale = yearsToFetch({ first, thisYear, snapshots, refresh });
const totals = fetchTotals(config.user, stale, config.privateContributions);
const fresh = new Map(stale.map((year) => [year, fetchActivity(owners, year)]));
// What the user worked on, in any year, before the snapshots name its new repositories.
const repos = ownWork(owners.flatMap(fetchRepos), config.user, [
  ...[...snapshots.values()].flatMap((s) => s.activity),
  ...[...fresh.values()].flat(),
]);
for (const year of stale) {
  const counted = totals.find((t) => t.year === year);
  const snapshot = takeSnapshot(config, {
    year,
    final: year < thisYear,
    totals: counted ?? { public: 0, private: 0 },
    days: counted?.days,
    activity: fresh.get(year) ?? [],
    merged: searchMergedPRs(owners, `${year}-01-01..${year}-12-31`),
    filed: searchFiledIssues(owners, `${year}-01-01..${year}-12-31`),
    repos,
  });
  snapshots.set(year, snapshot);
  await Bun.write(
    join(root, SNAPSHOTS, `${year}.json`),
    serializeSnapshot(snapshot),
  );
  console.log(`${SNAPSHOTS}/${year}.json`);
}

// Snapshots from before the days were kept get them, and nothing else changes.
const dayless = yearsWithoutDays(config, snapshots.values());
for (const { year, days } of fetchTotals(
  config.user,
  dayless,
  config.privateContributions,
)) {
  const snapshot = snapshots.get(year);
  if (!snapshot || !days.length) continue;
  snapshot.days = days;
  await Bun.write(
    join(root, SNAPSHOTS, `${year}.json`),
    serializeSnapshot(snapshot),
  );
  console.log(`${SNAPSHOTS}/${year}.json (days)`);
}

// Snapshots from before the issues were kept get them, and their reviews are
// written again to list them.
const backfilled: number[] = [];
for (const year of yearsWithoutIssues(snapshots.values())) {
  const snapshot = snapshots.get(year);
  if (!snapshot) continue;
  snapshot.filed = searchFiledIssues(owners, `${year}-01-01..${year}-12-31`);
  if (snapshot.filed.length) backfilled.push(year);
  await Bun.write(
    join(root, SNAPSHOTS, `${year}.json`),
    serializeSnapshot(snapshot),
  );
  console.log(`${SNAPSHOTS}/${year}.json (issues)`);
}

const chart = {
  repos,
  snapshots: [...snapshots.values()].sort((a, b) => a.year - b.year),
};

const { contributions, issues } = config.sections;
const since = (days: number) =>
  daysBefore(now, days).toISOString().slice(0, 10);
const merged = contributions.enabled
  ? searchMergedPRs(owners, `>=${since(contributions.sinceDays)}`)
  : [];
const filed = issues.enabled
  ? searchFiledIssues(owners, `>=${since(issues.sinceDays)}`)
  : [];
// A card cannot load an image, so the avatars it shows are put inside it.
const shown = [
  ...(contributions.style === "images" ? upstreamGroups(merged, config) : []),
  ...(issues.style === "images" ? issueGroups(filed, config) : []),
];
// The times of the commits are asked for only when a card that draws them is.
const yearStart = `${thisYear}-01-01T00:00:00Z`;
const commits = needsCommitTimes(config)
  ? fetchCommitTimes(
      repos.filter((repo) => repo.pushedAt >= yearStart),
      fetchUserId(config.user),
      yearStart,
      now.toISOString(),
    )
  : undefined;
const cardData = {
  ...chart,
  commits,
  merged,
  filed,
  avatars: await fetchImages(shown.map(({ repo }) => repo.owner.avatarUrl)),
};
// The README's cards before the reviews, which show the ones they share.
const assets = buildAssets(config, cardData, now);
const warned = new Set<string>();

// Reviews before the README, so that it can link every year that has one.
const dir = join(root, config.reviews.dir);
const existing = await yearFiles(dir, "md");
if (config.reviews.enabled) {
  const all = flags["all-years"];
  for (const year of yearsToBuild({
    first,
    thisYear,
    existing,
    all,
    only,
    also: backfilled,
  })) {
    const snapshot = snapshots.get(year);
    if (!snapshot) continue;
    const cards = reviewCards(config, chart, snapshot, now);
    const shared = shareCards(
      cards.activity,
      snapshot,
      assets,
      relative(dir, root),
    );
    const review = renderReview(config, snapshot, {
      ...cards,
      activity: shared.cards,
    });
    if (!review) continue;
    await Bun.write(join(dir, `${year}.md`), review);
    // The images of a review live next to it, and are drawn again only with it.
    rmSync(join(dir, "assets", String(year)), { recursive: true, force: true });
    for (const [path, content] of [...shared.own, ...cards.created].flatMap(
      renderBoth,
    )) {
      await Bun.write(join(dir, path), content);
    }
    if (cards.activity.length || cards.created.length)
      await Bun.write(join(dir, GAP), gapImage());
    for (const warning of cards.warnings) warned.add(`reviews: ${warning}`);
    existing.set(year, review);
    console.log(`${config.reviews.dir}/${year}.md`);
  }
}
for (const warning of warned) console.warn(`warning: ${warning}`);

const data = { ...cardData, years: [...existing.keys()] };
for (const [path, content] of assets)
  await Bun.write(join(root, path), content);
// An image that no card draws any more would stay in the repository for good.
const drawn = new Glob("assets/**/*.svg").scan({ cwd: root, absolute: true });
for await (const file of drawn) {
  if (!assets.has(relative(root, file))) rmSync(file);
}
console.log("assets/");

const readmeFile = Bun.file(join(root, "README.md"));
const { text, warnings } = fillReadme(
  await readmeFile.text(),
  config,
  data,
  now,
);
for (const warning of warnings) console.warn(`warning: ${warning}`);
await Bun.write(readmeFile, text);
console.log("README.md");
