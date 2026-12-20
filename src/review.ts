import { gallery, type ReviewCards, WIDE } from "./cards/index.ts";
import type { Config } from "./config.ts";
import { esc, number, plural, stars, sub, truncate } from "./format.ts";
import type { Activity } from "./github.ts";
import { byRepo, issuesByRepo, repoLabel } from "./repos.ts";
import { isEmpty, type ReleaseSummary, type Snapshot } from "./snapshot.ts";

export const IN_PROGRESS = "<!-- profile:review:in-progress -->";
export const FINAL = "<!-- profile:review:final -->";

/**
 * The years whose review has to be written: the ones without a file, and the
 * ones still in progress. A finished year is written once and then left alone,
 * so it keeps what GitHub knew at the time, and any notes added by hand.
 */
export function yearsToBuild(options: {
  first: number;
  thisYear: number;
  existing: Map<number, string>;
  all?: boolean;
  only?: number | null;
  /** Years whose snapshot gained something that their review should show. */
  also?: number[];
}): number[] {
  const years: number[] = [];
  for (let year = options.first; year <= options.thisYear; year++) {
    const text = options.existing.get(year);
    const settled = text !== undefined && !text.includes(IN_PROGRESS);
    const asked =
      options.all || options.only === year || options.also?.includes(year);
    if (!settled || asked) years.push(year);
  }
  return years;
}

function totalsLine(activity: Activity[], hidden: number): string | null {
  const total = (kind: "commits" | "prs" | "issues" | "reviews") =>
    activity.reduce((sum, row) => sum + row[kind], 0);
  const parts = [
    plural(total("commits"), "commit"),
    plural(total("prs"), "pull request"),
    plural(total("issues"), "issue"),
    plural(total("reviews"), "review"),
  ].filter((part) => !part.startsWith("0 "));
  const count = hidden > 0 ? `**${plural(hidden, "contribution")}**` : null;
  const last = parts.pop();
  if (!last) return count ? `${count} in private repositories.` : null;
  const list = parts.length ? `${parts.join(", ")} and ${last}` : last;
  const where = plural(
    activity.length,
    "public repository",
    "public repositories",
  );
  return `**${list}** across ${where}${count ? `, and ${count} in private ones` : ""}.`;
}

function mostActive(activity: Activity[], limit: number): string[] {
  const top = activity
    .filter((row) => row.commits + row.prs + row.issues + row.reviews > 0)
    .sort(
      (a, b) =>
        b.commits - a.commits ||
        b.prs - a.prs ||
        b.issues - a.issues ||
        b.reviews - a.reviews,
    )
    .slice(0, limit);
  if (!top.length) return [];
  // Only the columns that have a number in them.
  const columns = (
    [
      ["commits", "Commits"],
      ["prs", "Pull requests"],
      ["issues", "Issues"],
      ["reviews", "Reviews"],
    ] as const
  ).filter(([kind]) => top.some((row) => row[kind] > 0));
  const row = (cells: string[]) => `| ${cells.join(" | ")} |`;
  return [
    "## Most active",
    "",
    row(["Repository", ...columns.map(([, title]) => title)]),
    row([":--", ...columns.map(() => "--:")]),
    ...top.map((entry) =>
      row([
        `[${entry.repo.nameWithOwner}](${entry.repo.url})`,
        ...columns.map(([kind]) => (entry[kind] ? number(entry[kind]) : "")),
      ]),
    ),
    "",
  ];
}

function releasesByRepo(released: ReleaseSummary[], user: string): string[] {
  const perRepo = new Map<string, ReleaseSummary[]>();
  for (const rel of released) {
    perRepo.set(rel.repo.nameWithOwner, [
      ...(perRepo.get(rel.repo.nameWithOwner) ?? []),
      rel,
    ]);
  }
  return [...perRepo.values()].map((list) => {
    const repo = (list[0] as ReleaseSummary).repo;
    const tags = list
      .map((rel) => `[${esc(rel.tagName)}](${rel.url})`)
      .join(", ");
    return `- **[${repoLabel(repo, user)}](${repo.url})** — ${tags}`;
  });
}

/**
 * The review of one year as markdown, or null when the year left no trace.
 * With cards, the year is drawn first and told after.
 */
export function renderReview(
  config: Config,
  snapshot: Snapshot,
  cards?: Pick<ReviewCards, "activity" | "created">,
): string | null {
  if (isEmpty(snapshot)) return null;
  const { year, final, activity, merged, filed, created, released } = snapshot;

  const out = [`# ${year} in review`, ""];
  if (!final) {
    out.push(
      "<sub>In progress: rebuilt on every run until the year is over.</sub>",
      "",
    );
  }

  if (cards?.activity.length)
    out.push(...gallery(cards.activity, WIDE.review), "");

  const totals = totalsLine(activity, snapshot.totals.private);
  if (totals) out.push(totals, "");

  if (created.length && cards?.created.length) {
    out.push(
      "## New repositories",
      "",
      ...gallery(cards.created, WIDE.review),
      "",
    );
  } else if (created.length) {
    out.push("## New repositories", "");
    for (const repo of created) {
      const description = repo.description
        ? ` — ${esc(truncate(repo.description, config.descriptionLength))}`
        : "";
      const meta = [repo.language, repo.isArchived ? "archived" : null].filter(
        (m) => m !== null,
      );
      out.push(
        `- **[${repoLabel(repo, config.user)}](${repo.url})**${description}${sub(meta)}`,
      );
    }
    out.push("");
  }

  out.push(...mostActive(activity, config.reviews.topRepos));

  if (released.length) {
    out.push("## Releases", "", ...releasesByRepo(released, config.user), "");
  }

  if (merged.length) {
    out.push("## Merged upstream", "");
    const groups = byRepo(merged).sort(
      (a, b) =>
        b.prs.length - a.prs.length ||
        b.repo.stargazerCount - a.repo.stargazerCount,
    );
    for (const { repo, prs } of groups) {
      // Beside a name, the stars stay on its line: <sub> would lower them.
      out.push(
        `- **[${repo.nameWithOwner}](${repo.url})** ${stars(repo.stargazerCount)}`,
      );
      for (const pr of prs.toReversed())
        out.push(`  - [${esc(pr.title)}](${pr.url})`);
    }
    out.push("");
  }

  if (filed?.length) {
    out.push("## Issues filed", "");
    const groups = issuesByRepo(filed).sort(
      (a, b) =>
        b.issues.length - a.issues.length ||
        b.repo.stargazerCount - a.repo.stargazerCount,
    );
    for (const { repo, issues } of groups) {
      out.push(
        `- **[${repo.nameWithOwner}](${repo.url})** ${stars(repo.stargazerCount)}`,
      );
      for (const issue of issues.toReversed()) {
        const closed = issue.completed ? " — closed as completed" : "";
        out.push(`  - [${esc(issue.title)}](${issue.url})${closed}`);
      }
    }
    out.push("");
  }

  out.push(final ? FINAL : IN_PROGRESS, "");
  return out.join("\n");
}
