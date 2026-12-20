import { describe, expect, test } from "bun:test";

import { reviewCards } from "../src/cards/index.ts";
import {
  FINAL,
  IN_PROGRESS,
  renderReview,
  yearsToBuild,
} from "../src/review.ts";
import {
  activity,
  config,
  issue,
  NOW,
  pr,
  release,
  repo,
  rows,
  shown,
  snapshot,
} from "./fixtures.ts";

function review(
  over: Parameters<typeof snapshot>[1] & { year?: number } = {},
  options: object = {},
) {
  const { year = 2026, ...data } = over;
  return renderReview(config(options), snapshot(year, data, options));
}

describe("yearsToBuild", () => {
  const existing = new Map([
    [2024, `# 2024\n${FINAL}\n`],
    [2025, "# 2025, final and edited by hand, marker removed\n"],
    [2026, `# 2026\n${IN_PROGRESS}\n`],
  ]);
  const range = { first: 2023, thisYear: 2026, existing };

  test("the missing years and the ones in progress", () => {
    expect(yearsToBuild(range)).toEqual([2023, 2026]);
  });

  test("a year still in progress is built once more after it ends", () => {
    expect(yearsToBuild({ ...range, thisYear: 2027 })).toEqual([
      2023, 2026, 2027,
    ]);
  });

  test("one final year, or all of them, on request", () => {
    expect(yearsToBuild({ ...range, only: 2024 })).toEqual([2023, 2024, 2026]);
    expect(yearsToBuild({ ...range, all: true })).toEqual([
      2023, 2024, 2025, 2026,
    ]);
  });

  test("a final year whose snapshot gained something", () => {
    expect(yearsToBuild({ ...range, also: [2025] })).toEqual([
      2023, 2025, 2026,
    ]);
  });
});

describe("renderReview", () => {
  test("nothing for a year in which nothing public happened", () => {
    const repos = [repo("later", { createdAt: "2027-01-01T00:00:00Z" })];
    expect(review({ repos })).toBeNull();
  });

  test("a whole year", () => {
    const text = review({
      final: true,
      activity: [
        activity("octo/app", { commits: 2528, prs: 57 }),
        activity("big/lib", { commits: 4, prs: 7, issues: 1 }),
        activity("employer/tool", { reviews: 3 }),
      ],
      merged: [
        pr("big/lib", 2, "2026-08-19T00:00:00Z", { stars: 28204 }),
        pr("small/tool", 9, "2026-08-01T00:00:00Z", { stars: 15 }),
        pr("big/lib", 1, "2026-07-02T00:00:00Z", { stars: 28204 }),
      ],
      repos: [
        repo("app", {
          createdAt: "2026-03-01T00:00:00Z",
          language: "Rust",
          releases: [
            release("v0.2.0", "2026-10-01T00:00:00Z"),
            release("v0.1.0", "2026-06-01T00:00:00Z"),
            release("v0.0.1", "2025-12-31T00:00:00Z"),
          ],
        }),
        repo("demo", {
          createdAt: "2026-01-15T00:00:00Z",
          isArchived: true,
          description: null,
        }),
        repo("older", { createdAt: "2019-01-01T00:00:00Z" }),
      ],
    });
    expect(text).toBe(
      [
        "# 2026 in review",
        "",
        "**2,532 commits, 64 pull requests, 1 issue and 3 reviews** across 3 public repositories.",
        "",
        "## New repositories",
        "",
        "- **[demo](https://github.com/octo/demo)** <sub>TypeScript · archived</sub>",
        "- **[app](https://github.com/octo/app)** — About app <sub>Rust</sub>",
        "",
        "## Most active",
        "",
        "| Repository | Commits | Pull requests | Issues | Reviews |",
        "| :-- | --: | --: | --: | --: |",
        "| [octo/app](https://github.com/octo/app) | 2,528 | 57 |  |  |",
        "| [big/lib](https://github.com/big/lib) | 4 | 7 | 1 |  |",
        "| [employer/tool](https://github.com/employer/tool) |  |  |  | 3 |",
        "",
        "## Releases",
        "",
        "- **[app](https://github.com/octo/app)** — [v0.1.0](https://example.test/releases/v0.1.0), [v0.2.0](https://example.test/releases/v0.2.0)",
        "",
        "## Merged upstream",
        "",
        "- **[big/lib](https://github.com/big/lib)** ★ 28k",
        "  - [Fix 1](https://github.com/big/lib/pull/1)",
        "  - [Fix 2](https://github.com/big/lib/pull/2)",
        "- **[small/tool](https://github.com/small/tool)** ★ 15",
        "  - [Fix 9](https://github.com/small/tool/pull/9)",
        "",
        FINAL,
        "",
      ].join("\n"),
    );
  });

  test("with cards, the year is drawn first and its new repositories are cards", () => {
    const options = { reviews: { cards: ["year", "repos"], style: "images" } };
    const repos = [repo("app", { createdAt: "2026-03-01T00:00:00Z" })];
    const year = snapshot(
      2026,
      { repos, activity: [activity("octo/app", { commits: 12 })], public: 12 },
      options,
    );
    const cards = reviewCards(
      config(options),
      { repos, snapshots: [year] },
      year,
      NOW,
    );
    expect(renderReview(config(options), year, cards)).toBe(
      [
        "# 2026 in review",
        "",
        "<sub>In progress: rebuilt on every run until the year is over.</sub>",
        "",
        ...rows(
          [
            shown(
              "assets/2026/year",
              "12 contributions in 2026. 12 public commits, 0 public pull requests, 1 new repository, 0 pull requests merged upstream.",
              768,
            ),
            shown(
              "assets/2026/repos",
              "Public commits in 2026 by repository: app 12.",
              768,
            ),
          ],
          768,
        ),
        "",
        "**12 commits** across 1 public repository.",
        "",
        "## New repositories",
        "",
        ...rows(
          [
            shown(
              "assets/2026/octo--app",
              "app: About app. TypeScript. Created Mar 1. 12 commits in 2026.",
              768,
              "https://github.com/octo/app",
            ),
          ],
          768,
        ),
        "",
        "## Most active",
        "",
        "| Repository | Commits |",
        "| :-- | --: |",
        "| [octo/app](https://github.com/octo/app) | 12 |",
        "",
        IN_PROGRESS,
        "",
      ].join("\n"),
    );
  });

  test("with the cards of the year alone, the new repositories stay a list", () => {
    const options = { reviews: { cards: ["year"] } };
    const repos = [repo("app", { createdAt: "2026-03-01T00:00:00Z" })];
    const year = snapshot(2026, { repos, public: 1 }, options);
    const cards = reviewCards(
      config(options),
      { repos, snapshots: [year] },
      year,
      NOW,
    );
    const text = renderReview(config(options), year, cards);
    expect(text).toContain("assets/2026/year-light.svg");
    expect(text).toContain(
      "- **[app](https://github.com/octo/app)** — About app <sub>TypeScript</sub>",
    );
  });

  test("the issues filed elsewhere, by project, the completed ones said so", () => {
    const text = review({
      filed: [
        issue("small/tool", 3, "2026-09-01T00:00:00Z", { stars: 15 }),
        issue("big/lib", 8, "2026-08-01T00:00:00Z", {
          stars: 28204,
          title: "Leak | crash",
        }),
        issue("big/lib", 5, "2026-03-01T00:00:00Z", {
          stars: 28204,
          completed: true,
        }),
      ],
    });
    const at = (text ?? "").indexOf("## Issues filed");
    expect((text ?? "").slice(at).split("\n").slice(0, 7)).toEqual([
      "## Issues filed",
      "",
      "- **[big/lib](https://github.com/big/lib)** ★ 28k",
      "  - [Bug 5](https://github.com/big/lib/issues/5) — closed as completed",
      "  - [Leak \\| crash](https://github.com/big/lib/issues/8)",
      "- **[small/tool](https://github.com/small/tool)** ★ 15",
      "  - [Bug 3](https://github.com/small/tool/issues/3)",
    ]);
  });

  test("issues alone make a review, and a snapshot from before them has none", () => {
    expect(
      review({ filed: [issue("big/lib", 1, "2026-03-01T00:00:00Z")] }),
    ).toContain("## Issues filed");
    const before = {
      ...snapshot(2026, { activity: [activity("octo/app", { commits: 1 })] }),
    };
    delete before.filed;
    expect(renderReview(config(), before)).not.toContain("## Issues filed");
  });

  test("a year in progress says so, and is marked to be built again", () => {
    const text = review({ activity: [activity("octo/app", { commits: 1 })] });
    expect(text).toContain("In progress");
    expect(text).toContain("**1 commit** across 1 public repository.");
    expect(text).toEndWith(`${IN_PROGRESS}\n`);
  });

  test("private contributions are a count next to the public numbers", () => {
    const both = review({
      activity: [activity("octo/app", { commits: 2, prs: 1 })],
      private: 10584,
    });
    expect(both).toContain(
      "**2 commits and 1 pull request** across 1 public repository, and **10,584 contributions** in private ones.",
    );
  });

  test("a year with only private contributions still has a review", () => {
    expect(review({ year: 2023, final: true, private: 1571 })).toBe(
      [
        "# 2023 in review",
        "",
        "**1,571 contributions** in private repositories.",
        "",
        FINAL,
        "",
      ].join("\n"),
    );
  });

  test("the table leaves out the columns that would be empty", () => {
    const text = review({
      activity: [
        activity("octo/a", { commits: 3 }),
        activity("octo/b", { commits: 2, prs: 1 }),
      ],
    });
    expect(text).toContain(
      [
        "| Repository | Commits | Pull requests |",
        "| :-- | --: | --: |",
        "| [octo/a](https://github.com/octo/a) | 3 |  |",
        "| [octo/b](https://github.com/octo/b) | 2 | 1 |",
      ].join("\n"),
    );
  });

  test("topRepos limits the table, excluded repositories stay out of the lists", () => {
    const text = review(
      {
        activity: [
          activity("octo/a", { commits: 3 }),
          activity("octo/b", { commits: 2 }),
          activity("octo/c", { commits: 1 }),
        ],
        repos: [repo("bug-repro"), repo("octo")],
      },
      { reviews: { topRepos: 2 }, exclude: { repos: ["*-repro"] } },
    );
    expect(text).toContain("octo/b");
    expect(text).not.toContain("octo/c");
    expect(text).not.toContain("New repositories");
  });
});
