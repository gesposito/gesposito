// Draws every card there is into .preview/, with your data, in both themes: a
// page to choose from before listing cards in profile.config.json. The cards
// are grouped by the component they are built from.
//
//   bun gallery           from the snapshots, and what was fetched last time
//   bun gallery --fetch   ask GitHub for the repositories and commit times again
//
// The snapshots are read as they are: run `bun generate` first for today's.

import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  activityCards,
  type CardData,
  type Placed,
  recentCards,
  renderBoth,
  upstreamCards,
} from "./cards/index.ts";
import { ACTIVITY_CARDS, parseConfig } from "./config.ts";
import { attr, daysBefore } from "./format.ts";
import {
  fetchCommitTimes,
  fetchImages,
  fetchRepos,
  fetchUserId,
  searchMergedPRs,
  viewerLogin,
} from "./github.ts";
import { ownWork, upstreamGroups } from "./repos.ts";
import { parseSnapshot } from "./snapshot.ts";

const root = resolve(import.meta.dir, "..");
const out = join(root, ".preview");
const now = new Date();
const config = parseConfig(
  await Bun.file(join(root, "profile.config.json")).json(),
);
config.user ||= viewerLogin();
// Every card is drawn whole here, whatever the config leaves out of it.
config.sections.recent.show = [
  ...new Set([...config.sections.recent.show, "weeks" as const]),
];

const snapshots = readdirSync(join(root, "snapshots"))
  .filter((file) => /^\d{4}\.json$/.test(file))
  .map(async (file) =>
    parseSnapshot(await Bun.file(join(root, "snapshots", file)).text(), file),
  );

type Fetched = Pick<CardData, "repos" | "merged" | "avatars" | "commits">;
const cache = join(out, "data.json");
let fetched: Fetched;
if (existsSync(cache) && !Bun.argv.includes("--fetch")) {
  fetched = (await Bun.file(cache).json()) as Fetched;
} else {
  const owners = [config.user, ...config.orgs];
  const since = daysBefore(now, config.sections.contributions.sinceDays)
    .toISOString()
    .slice(0, 10);
  const merged = searchMergedPRs(owners, `>=${since}`);
  const avatars = upstreamGroups(merged, config).map(
    ({ repo }) => repo.owner.avatarUrl,
  );
  fetched = {
    repos: owners.flatMap(fetchRepos),
    merged,
    avatars: await fetchImages(avatars),
  };
}
if (!fetched.commits) {
  const year = now.getUTCFullYear();
  const start = `${year}-01-01T00:00:00Z`;
  const active = fetched.repos.filter((repo) => repo.pushedAt >= start);
  fetched.commits = fetchCommitTimes(
    active,
    fetchUserId(config.user),
    start,
    now.toISOString(),
  );
  await Bun.write(cache, JSON.stringify(fetched));
}

const years = (await Promise.all(snapshots)).sort((a, b) => a.year - b.year);
const data: CardData = {
  ...fetched,
  repos: ownWork(
    fetched.repos,
    config.user,
    years.flatMap((s) => s.activity),
  ),
  snapshots: years,
};
const activity = activityCards(config, data, now, ACTIVITY_CARDS);
const recent = recentCards(config, data, now);
const named = (...names: string[]) =>
  activity.placed.filter((card) =>
    names.some((name) => card.file === `assets/${name}`),
  );

/** What a group of cards is built from, where that lives, and the cards. */
type Section = [title: string, source: string, cards: Placed[]];
const sections: Section[] = [
  [
    "Column chart",
    "src/cards/parts/column-chart.ts",
    named("history", "skyline", "rhythm"),
  ],
  ["Heatmap", "src/cards/parts/heatmap.ts", named("heatmap")],
  [
    "Segmented meter",
    "src/cards/parts/segmented-meter.ts",
    named("year", "languages"),
  ],
  ["Stat", "src/cards/parts/stat.ts", named("versus", "records")],
  ["Treemap", "src/cards/parts/treemap.ts", named("treemap")],
  ["Streak", "src/cards/parts/streak.ts", named("streak")],
  ["Dial", "src/cards/parts/dial.ts", named("dial")],
  [
    "Sparkline",
    'src/cards/parts/sparkline.ts, with "weeks" in sections.recent.show',
    recent,
  ],
  ["Meter and Waterfall", "ui-sdk's own", named("repos", "spans")],
  ["Avatar", "ui-sdk's own", upstreamCards(config, data)],
];

for (const [, , cards] of sections) {
  for (const card of cards) {
    for (const [path, svg] of renderBoth(card))
      await Bun.write(join(out, "gallery", path), svg);
  }
}

const figure = (card: Placed, theme: string) =>
  `<figure><img src="gallery/${card.file}-${theme}.svg" width="${card.width}" alt="${attr(card.label)}"><figcaption>${card.file.replace("assets/", "")}</figcaption></figure>`;

const panel = (theme: string) =>
  `<div class="panel ${theme}">${sections
    .filter(([, , cards]) => cards.length)
    .map(
      ([title, source, cards]) =>
        `<h2>${title} <code>${attr(source)}</code></h2><div class="cards">${cards.map((card) => figure(card, theme)).join("")}</div>`,
    )
    .join("")}</div>`;

const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cards</title>
<style>
  body { margin: 0; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  .panel { padding: 24px max(16px, calc((100% - 846px) / 2)) 40px; }
  .light { background: #ffffff; color: #1f2328; }
  .dark { background: #0d1117; color: #f0f6fc; }
  h2 { margin: 24px 0 12px; font-size: 16px; }
  code { margin-left: 8px; font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; opacity: 0.6; }
  .cards { display: flex; flex-wrap: wrap; gap: 6px 4px; }
  figure { margin: 0; }
  img { display: block; max-width: 100%; height: auto; }
  figcaption { margin: 4px 2px 10px; font: 11px ui-monospace, SFMono-Regular, Menlo, monospace; opacity: 0.6; }
</style>
${panel("light")}
${panel("dark")}
</html>
`;
await Bun.write(join(out, "gallery.html"), page);
for (const warning of activity.warnings) console.warn(`warning: ${warning}`);
console.log(".preview/gallery.html");
if (Bun.argv.includes("--open")) Bun.spawn(["open", join(out, "gallery.html")]);
