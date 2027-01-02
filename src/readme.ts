import {
  activityCards,
  type CardData,
  gallery,
  issueCards,
  languageDotPath,
  NO_DOT,
  recentCards,
  upstreamCards,
  WIDE,
} from "./cards/index.ts";
import type { Config, Group, Show } from "./config.ts";
import { attr, date, daysBefore, esc, html, number, stars, sub, truncate } from "./format.ts";
import type { Repo, RepoRef } from "./github.ts";
import {
  filedBy,
  isHidden,
  issueGroups,
  matches,
  mergedBy,
  recentRepos,
  releasesOf,
  repoLabel,
  upstreamGroups,
  visible,
} from "./repos.ts";
import { yearTotals } from "./stats.ts";

export interface ReadmeData extends CardData {
  /** The years that have a review file. */
  years: number[];
}

interface Rendered {
  lines: string[];
  warnings: string[];
}

type Section = keyof Config["sections"];

const byStars = (a: Repo, b: Repo) => b.stargazerCount - a.stargazerCount;

const link = (url: string, label: string) => `<a href="${attr(url)}">${label}</a>`;

/** The dot of the repository's language, as an image, or nothing. */
function dot(repo: Repo): string {
  const path = languageDotPath(repo);
  return path ? `<img src="${path}" width="10" height="10" alt=""> ` : "";
}

/** The cards and, unless the config drops it, the numbers of every year as a table under them. */
function activity(config: Config, data: ReadmeData, now: Date): Rendered {
  const withPrivate = config.privateContributions;
  const drawn = activityCards(config, data, now);
  const { placed } = drawn;
  const warnings = drawn.warnings.map((warning) => `activity: ${warning}`);
  const lines = gallery(placed, WIDE.readme);
  const years = yearTotals(data.snapshots)
    .filter((t) => t.public + t.private > 0)
    .toReversed();
  if (config.sections.activity.table && years.length) {
    const row = (cells: (string | number)[]) =>
      `| ${cells.map((c) => (typeof c === "number" ? number(c) : c)).join(" | ")} |`;
    const columns = withPrivate ? ["Public", "Private", "Total"] : ["Contributions"];
    lines.push(
      "",
      "<details>",
      "<summary>Contributions by year, as a table</summary>",
      "",
      row(["Year", ...columns]),
      row([":--", ...columns.map(() => "--:")]),
      ...years.map((t) =>
        row(
          withPrivate
            ? [String(t.year), t.public, t.private, t.public + t.private]
            : [String(t.year), t.public],
        ),
      ),
      "",
      "</details>",
    );
  }
  return { lines, warnings };
}

function meta(repo: Repo, show: Show[], now: Date): string[] {
  const parts: string[] = [];
  if (show.includes("language") && repo.language) parts.push(repo.language);
  if (show.includes("stars") && repo.stargazerCount > 0) parts.push(stars(repo.stargazerCount));
  if (show.includes("pushed")) parts.push(date(repo.pushedAt, now));
  return parts;
}

function repoLine(repo: Repo, config: Config, show: Show[], now: Date): string {
  const description =
    show.includes("description") && repo.description
      ? ` — ${esc(truncate(repo.description, config.descriptionLength))}`
      : "";
  return `- **[${repoLabel(repo, config.user)}](${repo.url})**${description}${sub(meta(repo, show, now))}`;
}

/** A cell of the grid: the name, what it is, and the small print with the language dot. */
function repoCard(repo: Repo, config: Config, show: Show[], now: Date): string {
  const lines = [link(repo.url, `<b>${html(repoLabel(repo, config.user))}</b>`)];
  if (show.includes("description") && repo.description) {
    lines.push(html(truncate(repo.description, config.descriptionLength)));
  }
  const small = meta(repo, show, now);
  if (small.length) {
    const withDot = show.includes("language") ? dot(repo) : "";
    lines.push(`<sub>${withDot}${small.join(" · ")}</sub>`);
  }
  return `<td width="50%" valign="top">${lines.join("<br>")}</td>`;
}

function recent(config: Config, data: ReadmeData, now: Date): Rendered {
  const { show, style } = config.sections.recent;
  if (style === "images")
    return {
      lines: gallery(recentCards(config, data, now), WIDE.readme),
      warnings: [],
    };
  const repos = recentRepos(data.repos, config);
  if (style === "list" || !repos.length) {
    return {
      lines: repos.map((repo) => repoLine(repo, config, show, now)),
      warnings: [],
    };
  }
  const lines = ["<table>"];
  for (let i = 0; i < repos.length; i += 2) {
    const pair = repos.slice(i, i + 2).map((repo) => repoCard(repo, config, show, now));
    if (pair.length === 1) pair.push('<td width="50%"></td>');
    lines.push("<tr>", ...pair, "</tr>");
  }
  lines.push("</table>");
  return { lines, warnings: [] };
}

/** The repositories of a group: the named ones in the order given, then the ones by topic. */
function groupRepos(group: Group, config: Config, repos: Repo[], warnings: string[]): Repo[] {
  const pool = repos.filter(
    (r) => !isHidden(r, config) && (group.archived || !config.exclude.archived || !r.isArchived),
  );
  const picked = new Set<Repo>();
  for (const pattern of group.repos ?? []) {
    const found = pool.filter((r) => matches(r, pattern)).sort(byStars);
    if (!found.length) {
      warnings.push(`projects: "${pattern}" in "${group.title}" matches no public repository`);
    }
    for (const repo of found) picked.add(repo);
  }
  const topics = (group.topics ?? []).map((t) => t.toLowerCase());
  const tagged = pool.filter((r) => r.topics.some((t) => topics.includes(t.toLowerCase())));
  for (const repo of tagged.sort(byStars)) picked.add(repo);
  return [...picked];
}

/** More pixels than a page of GitHub is wide. */
const FULL_WIDTH = 3000;

/** Up to three groups side by side, each a column of repositories. */
function projectColumns(groups: { title: string; repos: Repo[] }[]): string[] {
  const lines: string[] = [];
  for (let i = 0; i < groups.length; i += 3) {
    const row = groups.slice(i, i + 3);
    // GitHub makes a table as wide as what is in it, and a share of that is no
    // width at all. Columns that ask for more than any page has are given the
    // whole page, in equal parts, and shrink with it.
    const width = Math.round(FULL_WIDTH / row.length);
    lines.push(
      "<table>",
      "<tr>",
      ...row.map((g) => `<th width="${width}" align="left">${html(g.title)}</th>`),
      "</tr>",
      "<tr>",
      ...row.map((g) => {
        const repos = g.repos.map((repo) => {
          // A non-breaking space keeps the stars on the line of the name. They are
          // as large as it: <sub> would lower them, and GitHub removes <small>.
          const count =
            repo.stargazerCount > 0
              ? `&nbsp;${stars(repo.stargazerCount).replace(" ", "&nbsp;")}`
              : "";
          // Without its owner, which is in the link: a third of the page is
          // too narrow for both, and the name would break at a hyphen.
          const name = link(repo.url, html(repo.name));
          // An empty dot keeps a name without a language in line with the others.
          const blank = `<img src="${NO_DOT}" width="10" height="10" alt=""> `;
          return `${dot(repo) || blank}${name}${count}`;
        });
        return `<td valign="top">${repos.join("<br>")}</td>`;
      }),
      "</tr>",
      "</table>",
    );
  }
  return lines;
}

function projects(config: Config, data: ReadmeData, now: Date): Rendered {
  const { groups, style, maxAgeDays } = config.sections.projects;
  const since = maxAgeDays ? daysBefore(now, maxAgeDays).toISOString() : "";
  const warnings: string[] = [];
  const filled = groups
    .map((group) => ({
      title: group.title,
      // Filtered last: a name that matches an old repository is no mistake to warn of.
      repos: groupRepos(group, config, data.repos, warnings).filter((r) => r.pushedAt >= since),
    }))
    .filter((group) => group.repos.length);

  if (style === "columns") return { lines: projectColumns(filled), warnings };

  const lines: string[] = [];
  for (const group of filled) {
    if (style === "list") {
      if (lines.length) lines.push("");
      lines.push(`**${esc(group.title)}**`, "");
      const show: Show[] = ["description", "language", "stars"];
      lines.push(...group.repos.map((repo) => repoLine(repo, config, show, now)));
    } else {
      const links = group.repos.map((r) => `[${repoLabel(r, config.user)}](${r.url})`);
      lines.push(`- **${esc(group.title)}** — ${links.join(" · ")}`);
    }
  }
  return { lines, warnings };
}

/** The latest release of each repository, newest first. */
function releases(config: Config, data: ReadmeData, now: Date): Rendered {
  const { limit, maxAgeDays, prereleases } = config.sections.releases;
  const since = maxAgeDays ? daysBefore(now, maxAgeDays).toISOString() : "";
  const seen = new Set<string>();
  const latest = releasesOf(visible(data.repos, config), prereleases).filter((rel) => {
    if (rel.publishedAt < since || seen.has(rel.repo.nameWithOwner)) return false;
    seen.add(rel.repo.nameWithOwner);
    return true;
  });
  const lines = latest.slice(0, limit).map((rel) => {
    const name = `**[${repoLabel(rel.repo, config.user)}](${rel.repo.url})**`;
    const tag = `[\`${rel.tagName.replace(/`/g, "")}\`](${rel.url})`;
    return `- ${name} ${tag}${sub([date(rel.publishedAt, now)])}`;
  });
  return { lines, warnings: [] };
}

/** A line or a row per project of others: its latest item, and how many there were. */
function upstreamLines(
  style: "list" | "table",
  groups: { repo: RepoRef; items: { title: string; url: string }[] }[],
  word: "merged" | "filed",
  search: (repo: RepoRef) => string,
): string[] {
  if (style === "table") {
    const rows = groups.flatMap(({ repo, items }) => {
      const latest = items[0];
      if (!latest) return [];
      const avatar = `<img src="${attr(repo.owner.avatarUrl)}" width="36" height="36" align="left" alt="">`;
      const name = `${link(repo.url, `<b>${html(repo.nameWithOwner)}</b>`)} ${stars(repo.stargazerCount)}`;
      const count = link(search(repo), `<b>${items.length}</b>`);
      return [
        "<tr>",
        // The avatar floats in the cell of the text: in a cell of its own, a
        // narrow page squeezes it away.
        `<td>${link(repo.url, avatar)}${name}<br>${link(latest.url, html(latest.title))}</td>`,
        `<td align="center">${count}<br><sub>${word}</sub></td>`,
        "</tr>",
      ];
    });
    return rows.length ? ["<table>", ...rows, "</table>"] : [];
  }
  return groups.flatMap(({ repo, items }) => {
    const [latest, ...rest] = items;
    if (!latest) return [];
    const more = rest.length ? ` and [${rest.length} more](${search(repo)})` : "";
    // Beside a name, the stars stay on its line: <sub> would lower them.
    const name = `**[${repo.nameWithOwner}](${repo.url})** ${stars(repo.stargazerCount)}`;
    return [`- ${name} — [${esc(latest.title)}](${latest.url})${more}`];
  });
}

/** One entry per project: its latest merged pull request, and how many there were. */
function contributions(config: Config, data: ReadmeData): Rendered {
  const { style } = config.sections.contributions;
  if (style === "images")
    return {
      lines: gallery(upstreamCards(config, data), WIDE.readme),
      warnings: [],
    };
  const groups = upstreamGroups(data.merged, config).map(({ repo, prs }) => ({
    repo,
    items: prs,
  }));
  const search = (repo: RepoRef) => mergedBy(repo, config.user);
  return {
    lines: upstreamLines(style, groups, "merged", search),
    warnings: [],
  };
}

/** One entry per project: the latest issue the user filed in it, and how many there were. */
function issues(config: Config, data: ReadmeData): Rendered {
  const { style } = config.sections.issues;
  if (style === "images")
    return {
      lines: gallery(issueCards(config, data), WIDE.readme),
      warnings: [],
    };
  const groups = issueGroups(data.filed ?? [], config).map(({ repo, issues: items }) => ({
    repo,
    items,
  }));
  const search = (repo: RepoRef) => filedBy(repo, config.user);
  return { lines: upstreamLines(style, groups, "filed", search), warnings: [] };
}

function reviews(config: Config, data: ReadmeData): Rendered {
  if (!data.years.length) return { lines: [], warnings: [] };
  // Absolute links, because the README is also rendered on the profile page.
  const base = `https://github.com/${config.user}/${config.user}/blob/HEAD/${config.reviews.dir}`;
  const links = data.years.toSorted((a, b) => b - a).map((y) => `[${y}](${base}/${y}.md)`);
  return { lines: [links.join(" · ")], warnings: [] };
}

const SECTIONS: Record<Section, (config: Config, data: ReadmeData, now: Date) => Rendered> = {
  activity,
  recent,
  projects,
  releases,
  contributions,
  issues,
  reviews,
};

/**
 * Rewrites what sits between each pair of `<!-- profile:NAME:start -->` and
 * `<!-- profile:NAME:end -->` markers. The rest of the README is left as it is,
 * and the markers decide the order of the sections.
 */
export function fillReadme(
  readme: string,
  config: Config,
  data: ReadmeData,
  now: Date,
): { text: string; warnings: string[] } {
  const heading = "#".repeat(config.headingLevel);
  const warnings: string[] = [];
  let text = readme;
  for (const [name, render] of Object.entries(SECTIONS) as [
    Section,
    (typeof SECTIONS)[Section],
  ][]) {
    const { enabled, title } = config.sections[name];
    const block = new RegExp(
      `(<!-- profile:${name}:start -->)[\\s\\S]*?(<!-- profile:${name}:end -->)`,
    );
    if (!block.test(text)) {
      if (enabled) warnings.push(`README.md has no profile:${name} markers, section skipped`);
      continue;
    }
    const rendered = enabled ? render(config, data, now) : { lines: [], warnings: [] };
    warnings.push(...rendered.warnings);
    // A section without a title has no heading.
    const head = title ? `${heading} ${title}\n\n` : "";
    const body = rendered.lines.length ? `\n${head}${rendered.lines.join("\n")}\n` : "\n";
    text = text.replace(block, (_, start: string, end: string) => `${start}${body}${end}`);
  }
  return { text, warnings };
}
