import { describe, expect, test } from "bun:test";

import { fillReadme, type ReadmeData } from "../src/readme.ts";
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

const marked = (name: string) => `<!-- profile:${name}:start -->\n<!-- profile:${name}:end -->`;

function readmeData(over: Partial<ReadmeData> = {}): ReadmeData {
  return {
    repos: [],
    merged: [],
    years: [],
    snapshots: [],
    ...over,
  };
}

function section(name: string, over: object, data: Partial<ReadmeData>) {
  const { text, warnings } = fillReadme(marked(name), config(over), readmeData(data), NOW);
  const lines = text.split("\n").slice(1, -1);
  return { lines, warnings };
}

describe("fillReadme", () => {
  test("rewrites what is between the markers and nothing else", () => {
    const readme = `# Hello\n\n${marked("recent")}\n\nBye\n`;
    const data = readmeData({ repos: [repo("app")] });
    const { text } = fillReadme(readme, config(), data, NOW);
    expect(text).toBe(
      [
        "# Hello",
        "",
        "<!-- profile:recent:start -->",
        "### Recently active",
        "",
        "- **[app](https://github.com/octo/app)** — About app <sub>TypeScript · Dec 1</sub>",
        "<!-- profile:recent:end -->",
        "",
        "Bye",
        "",
      ].join("\n"),
    );
  });

  test("gives the same text when run on its own output", () => {
    const data = readmeData({ repos: [repo("app")], years: [2025, 2026] });
    const readme = `${marked("recent")}\n${marked("reviews")}\n`;
    const once = fillReadme(readme, config(), data, NOW).text;
    expect(fillReadme(once, config(), data, NOW).text).toBe(once);
  });

  test("empties a disabled section, heading included", () => {
    const filled = "<!-- profile:recent:start -->\n### Old\n\n- old\n<!-- profile:recent:end -->";
    const data = readmeData({ repos: [repo("app")] });
    const off = config({ sections: { recent: { enabled: false } } });
    expect(fillReadme(filled, off, data, NOW).text).toBe(marked("recent"));
  });

  test("warns about an enabled section that has no markers", () => {
    const off = { enabled: false };
    const only = config({
      sections: {
        activity: off,
        projects: off,
        releases: off,
        contributions: off,
        issues: off,
        reviews: off,
      },
    });
    const { text, warnings } = fillReadme("# Hello\n", only, readmeData(), NOW);
    expect(text).toBe("# Hello\n");
    expect(warnings).toEqual(["README.md has no profile:recent markers, section skipped"]);
  });

  test("uses the configured title and heading level", () => {
    const over = { headingLevel: 2, sections: { recent: { title: "Now" } } };
    expect(section("recent", over, { repos: [repo("app")] }).lines[0]).toBe("## Now");
  });
});

describe("recent", () => {
  const repos = [
    repo("old", { pushedAt: "2026-01-05T00:00:00Z" }),
    repo("new", {
      pushedAt: "2026-12-06T00:00:00Z",
      stargazerCount: 8,
      language: "Rust",
    }),
    repo("gone", { pushedAt: "2026-12-07T00:00:00Z", isArchived: true }),
    repo("octo", { pushedAt: "2026-12-07T00:00:00Z" }),
    repo("bug-repro", { pushedAt: "2026-12-07T00:00:00Z" }),
    repo("tool", { owner: "acme", pushedAt: "2026-11-01T00:00:00Z" }),
  ];
  const exclude = { exclude: { repos: ["*-repro"] } };

  test("newest first, without archived, excluded and the profile repository", () => {
    const { lines } = section("recent", exclude, { repos });
    expect(lines.slice(2)).toEqual([
      "- **[new](https://github.com/octo/new)** — About new <sub>Rust · ★ 8 · Dec 6</sub>",
      "- **[acme/tool](https://github.com/acme/tool)** — About tool <sub>TypeScript · Nov 1</sub>",
      "- **[old](https://github.com/octo/old)** — About old <sub>TypeScript · Jan 5</sub>",
    ]);
  });

  test("limit and show", () => {
    const over = {
      ...exclude,
      sections: { recent: { limit: 1, show: ["stars"] } },
    };
    expect(section("recent", over, { repos }).lines.slice(2)).toEqual([
      "- **[new](https://github.com/octo/new)** <sub>★ 8</sub>",
    ]);
  });

  test("archived repositories come back when asked", () => {
    const over = { exclude: { repos: ["*-repro"], archived: false } };
    expect(section("recent", over, { repos }).lines[2]).toContain("[gone]");
  });
});

describe("projects", () => {
  const repos = [
    repo("agent", { stargazerCount: 8 }),
    repo("action-a", { stargazerCount: 1 }),
    repo("action-b", { stargazerCount: 5 }),
    repo("ocr", { topics: ["macOS"] }),
    repo("legacy", { isArchived: true }),
    repo("evals", { owner: "acme" }),
  ];
  const groups = (list: object[], style = "compact") => ({
    sections: { projects: { groups: list, style } },
  });

  test("named repositories keep their order, globs go by stars", () => {
    const over = groups([{ title: "Tools", repos: ["acme/evals", "agent", "action-*"] }]);
    expect(section("projects", over, { repos }).lines[2]).toBe(
      "- **Tools** — [acme/evals](https://github.com/acme/evals) · [agent](https://github.com/octo/agent) · [action-b](https://github.com/octo/action-b) · [action-a](https://github.com/octo/action-a)",
    );
  });

  test("picks by topic, and lists a repository once", () => {
    const over = groups([{ title: "Mac", repos: ["ocr"], topics: ["macos"] }]);
    expect(section("projects", over, { repos }).lines[2]).toBe(
      "- **Mac** — [ocr](https://github.com/octo/ocr)",
    );
  });

  test("archived repositories only in a group that asks for them", () => {
    const hidden = groups([{ title: "Old", repos: ["legacy"] }]);
    const result = section("projects", hidden, { repos });
    expect(result.lines).toEqual([]);
    expect(result.warnings).toContain('projects: "legacy" in "Old" matches no public repository');

    const shown = groups([{ title: "Old", repos: ["legacy"], archived: true }]);
    expect(section("projects", shown, { repos }).lines[2]).toContain("[legacy]");
  });

  test("leaves out what had no push for maxAgeDays, without a warning", () => {
    const old = [
      repo("agent"),
      repo("inside", { pushedAt: "2025-12-08T00:00:00Z" }),
      repo("outside", { pushedAt: "2025-12-06T00:00:00Z" }),
    ];
    const list = [
      { title: "Tools", repos: ["agent", "inside", "outside"] },
      { title: "Old", repos: ["outside"] },
    ];
    const { lines, warnings } = section("projects", groups(list), { repos: old });
    expect(lines.slice(2)).toEqual([
      "- **Tools** — [agent](https://github.com/octo/agent) · [inside](https://github.com/octo/inside)",
    ]);
    expect(warnings.filter((w) => w.startsWith("projects:"))).toEqual([]);

    const all = { sections: { projects: { groups: list, maxAgeDays: 0 } } };
    expect(section("projects", all, { repos: old }).lines.join("")).toContain(
      "- **Old** — [outside]",
    );
  });

  test("the list style gives each repository its own line", () => {
    const over = groups([{ title: "Tools", repos: ["agent"] }], "list");
    expect(section("projects", over, { repos }).lines.slice(2)).toEqual([
      "**Tools**",
      "",
      "- **[agent](https://github.com/octo/agent)** — About agent <sub>TypeScript · ★ 8</sub>",
    ]);
  });
});

describe("releases", () => {
  const repos = [
    repo("lib", {
      releases: [
        release("v2.0.0-rc.1", "2026-11-20T00:00:00Z", { isPrerelease: true }),
        release("v1.1.0", "2026-10-21T00:00:00Z"),
        release("v1.0.0", "2026-09-01T00:00:00Z"),
        release("v3.0.0", "2026-12-01T00:00:00Z", { isDraft: true }),
      ],
    }),
    repo("walker", {
      owner: "acme",
      releases: [release("v0.2.1", "2026-11-28T00:00:00Z")],
    }),
    repo("ancient", { releases: [release("v0.1.0", "2019-01-01T00:00:00Z")] }),
  ];

  test("the latest of each repository, without drafts, prereleases and old ones", () => {
    expect(section("releases", {}, { repos }).lines.slice(2)).toEqual([
      "- **[acme/walker](https://github.com/acme/walker)** [`v0.2.1`](https://example.test/releases/v0.2.1) <sub>Nov 28</sub>",
      "- **[lib](https://github.com/octo/lib)** [`v1.1.0`](https://example.test/releases/v1.1.0) <sub>Oct 21</sub>",
    ]);
  });

  test("prereleases and any age when configured", () => {
    const over = {
      sections: { releases: { prereleases: true, maxAgeDays: 0 } },
    };
    const { lines } = section("releases", over, { repos });
    expect(lines[3]).toContain("[`v2.0.0-rc.1`]");
    expect(lines[4]).toContain("[`v0.1.0`]");
    expect(lines[4]).toContain("Jan 1, 2019");
  });
});

describe("contributions", () => {
  const merged = [
    pr("big/lib", 3, "2026-11-13T00:00:00Z", {
      title: "fix: `a[0]` | b",
      stars: 28204,
    }),
    pr("small/tool", 9, "2026-11-01T00:00:00Z", { stars: 15 }),
    pr("big/lib", 2, "2026-08-19T00:00:00Z", { stars: 28204 }),
    pr("big/lib", 1, "2026-08-02T00:00:00Z", { stars: 28204 }),
  ];

  test("one line per repository: the latest, and a link to the rest", () => {
    expect(section("contributions", {}, { merged }).lines.slice(2)).toEqual([
      "- **[big/lib](https://github.com/big/lib)** ★ 28k — [fix: `a[0]` \\| b](https://github.com/big/lib/pull/3) and [2 more](https://github.com/big/lib/pulls?q=is%3Apr%20is%3Amerged%20author%3Aocto)",
      "- **[small/tool](https://github.com/small/tool)** ★ 15 — [Fix 9](https://github.com/small/tool/pull/9)",
    ]);
  });

  test("minStars, exclude and limit", () => {
    const stars = { sections: { contributions: { minStars: 50 } } };
    expect(section("contributions", stars, { merged }).lines).toHaveLength(3);

    const exclude = { sections: { contributions: { exclude: ["big/*"] } } };
    expect(section("contributions", exclude, { merged }).lines[2]).toContain("small/tool");

    const limit = { sections: { contributions: { limit: 1 } } };
    expect(section("contributions", limit, { merged }).lines).toHaveLength(3);
  });
});

describe("issues", () => {
  const filed = [
    issue("big/lib", 7, "2026-11-20T00:00:00Z", {
      title: "Crash on `a | b`",
      stars: 28204,
    }),
    issue("small/tool", 3, "2026-11-01T00:00:00Z", {
      stars: 15,
      completed: true,
    }),
    issue("big/lib", 5, "2026-08-19T00:00:00Z", {
      stars: 28204,
      completed: true,
    }),
  ];

  test("one line per project: the latest, and a link to the rest", () => {
    expect(section("issues", {}, { filed }).lines).toEqual([
      "### Issues filed",
      "",
      "- **[big/lib](https://github.com/big/lib)** ★ 28k — [Crash on `a | b`](https://github.com/big/lib/issues/7) and [1 more](https://github.com/big/lib/issues?q=is%3Aissue%20author%3Aocto)",
      "- **[small/tool](https://github.com/small/tool)** ★ 15 — [Bug 3](https://github.com/small/tool/issues/3)",
    ]);
  });

  test("as a table, the count leads to the issues", () => {
    const over = { sections: { issues: { style: "table", limit: 1 } } };
    const { lines } = section("issues", over, { filed });
    expect(lines.slice(2, 4)).toEqual(["<table>", "<tr>"]);
    expect(lines[5]).toBe(
      '<td align="center"><a href="https://github.com/big/lib/issues?q=is%3Aissue%20author%3Aocto"><b>2</b></a><br><sub>filed</sub></td>',
    );
    expect(lines.at(-1)).toBe("</table>");
  });

  test("minStars, exclude and limit, as for merged pull requests", () => {
    const stars = { sections: { issues: { minStars: 50 } } };
    expect(section("issues", stars, { filed }).lines).toHaveLength(3);
    const exclude = { sections: { issues: { exclude: ["lib"] } } };
    expect(section("issues", exclude, { filed }).lines.slice(2)).toHaveLength(1);
    const limit = { sections: { issues: { limit: 1 } } };
    expect(section("issues", limit, { filed }).lines).toHaveLength(3);
  });

  test("as cards, linked to the issues, and none without issues", () => {
    const over = { sections: { issues: { style: "images" } } };
    const { lines } = section("issues", over, { filed: filed.slice(1, 2) });
    expect(lines).toEqual([
      "### Issues filed",
      "",
      ...rows(
        [
          shown(
            "assets/issues/small--tool",
            "small/tool, 15 stars: 1 issue filed, 1 of them closed as completed, the latest &quot;Bug 3&quot;.",
            1100,
            "https://github.com/small/tool/issues?q=is%3Aissue%20author%3Aocto",
          ),
        ],
        1100,
      ),
    ]);
    expect(section("issues", over, {}).lines).toEqual([]);
  });
});

describe("reviews", () => {
  test("links every year, newest first", () => {
    expect(section("reviews", {}, { years: [2024, 2026, 2025] }).lines[2]).toBe(
      "[2026](https://github.com/octo/octo/blob/HEAD/reviews/2026.md) · [2025](https://github.com/octo/octo/blob/HEAD/reviews/2025.md) · [2024](https://github.com/octo/octo/blob/HEAD/reviews/2024.md)",
    );
  });

  test("nothing without a review", () => {
    expect(section("reviews", {}, {}).lines).toEqual([]);
  });
});

describe("visual styles", () => {
  test("a section without a title has no heading", () => {
    const over = { sections: { recent: { title: "" } } };
    expect(section("recent", over, { repos: [repo("app")] }).lines[0]).toStartWith("- **[app]");
  });

  test("recent as cards: two to a row, with the dot of the language", () => {
    const repos = [
      repo("agent", {
        pushedAt: "2026-12-06T00:00:00Z",
        stargazerCount: 8,
        language: "Rust",
      }),
      repo("notes", {
        pushedAt: "2026-12-05T00:00:00Z",
        description: "a <b> & `x<y`",
      }),
      repo("plain", {
        pushedAt: "2026-12-04T00:00:00Z",
        language: null,
        description: null,
      }),
    ];
    const over = { sections: { recent: { style: "cards" } } };
    expect(section("recent", over, { repos }).lines.slice(2)).toEqual([
      "<table>",
      "<tr>",
      '<td width="50%" valign="top"><a href="https://github.com/octo/agent"><b>agent</b></a><br>About agent<br><sub><img src="assets/lang/rust.svg" width="10" height="10" alt=""> Rust · ★ 8 · Dec 6</sub></td>',
      '<td width="50%" valign="top"><a href="https://github.com/octo/notes"><b>notes</b></a><br>a &lt;b&gt; &amp; <code>x&lt;y</code><br><sub><img src="assets/lang/typescript.svg" width="10" height="10" alt=""> TypeScript · Dec 5</sub></td>',
      "</tr>",
      "<tr>",
      '<td width="50%" valign="top"><a href="https://github.com/octo/plain"><b>plain</b></a><br><sub>Dec 4</sub></td>',
      '<td width="50%"></td>',
      "</tr>",
      "</table>",
    ]);
  });

  test("an HTML block has no empty line in it, which would end it", () => {
    const over = {
      sections: {
        recent: { style: "cards" },
        projects: {
          style: "columns",
          groups: [{ title: "All", repos: ["*"] }],
        },
        contributions: { style: "table" },
      },
    };
    const data = {
      repos: [repo("a"), repo("b")],
      merged: [pr("big/lib", 1, "2026-11-01T00:00:00Z")],
    };
    for (const name of ["recent", "projects", "contributions"]) {
      const { lines } = section(name, over, data);
      expect(lines.slice(2)).not.toContain("");
      expect(lines.at(-1)).toBe("</table>");
    }
  });

  test("projects as columns: three groups to a table", () => {
    const repos = [repo("agent", { stargazerCount: 8 }), repo("site"), repo("ocr"), repo("cli")];
    const groups = ["agent", "site", "ocr", "cli"].map((name) => ({
      title: name,
      repos: [name],
    }));
    const over = { sections: { projects: { style: "columns", groups } } };
    const { lines } = section("projects", over, { repos });
    expect(lines.filter((line) => line === "<table>")).toHaveLength(2);
    // In pixels, and more than a page has: a share of a table that is as wide
    // as what is in it would leave it narrow.
    expect(lines).toContain('<th width="1000" align="left">agent</th>');
    expect(lines).toContain('<th width="3000" align="left">cli</th>');
    expect(lines).toContain(
      '<td valign="top"><img src="assets/lang/typescript.svg" width="10" height="10" alt=""> <a href="https://github.com/octo/agent">agent</a>&nbsp;★&nbsp;8</td>',
    );
  });

  test("projects as columns: a repository of an organization goes by its name alone", () => {
    const repos = [
      repo("spec", {
        owner: "acme",
        nameWithOwner: "acme/spec",
        url: "https://github.com/acme/spec",
      }),
    ];
    const groups = [{ title: "Acme", repos: ["acme/*"] }];
    const over = { sections: { projects: { style: "columns", groups } } };
    const lines = section("projects", over, { repos }).lines.join("");
    expect(lines).toContain('<a href="https://github.com/acme/spec">spec</a>');
  });

  test("projects as columns: a name without a language keeps in line with the others", () => {
    const repos = [repo("app", { language: "Rust" }), repo("spec", { language: null })];
    const groups = [{ title: "All", repos: ["app", "spec"] }];
    const { lines } = section(
      "projects",
      { sections: { projects: { style: "columns", groups } } },
      {
        repos,
      },
    );
    expect(lines).toContain(
      '<td valign="top"><img src="assets/lang/rust.svg" width="10" height="10" alt=""> <a href="https://github.com/octo/app">app</a><br><img src="assets/no-language.svg" width="10" height="10" alt=""> <a href="https://github.com/octo/spec">spec</a></td>',
    );
  });

  test("contributions as a table: avatar, latest pull request, how many", () => {
    const merged = [
      pr("big/lib", 3, "2026-11-13T00:00:00Z", {
        title: "fix: `a[0]` <b>",
        stars: 28204,
      }),
      pr("big/lib", 2, "2026-08-19T00:00:00Z", { stars: 28204 }),
    ];
    const over = { sections: { contributions: { style: "table" } } };
    expect(section("contributions", over, { merged }).lines.slice(2)).toEqual([
      "<table>",
      "<tr>",
      '<td><a href="https://github.com/big/lib"><img src="https://avatars.example.test/big?s=80&amp;v=4" width="36" height="36" align="left" alt=""></a><a href="https://github.com/big/lib"><b>big/lib</b></a> ★ 28k<br><a href="https://github.com/big/lib/pull/3">fix: <code>a[0]</code> &lt;b&gt;</a></td>',
      '<td align="center"><a href="https://github.com/big/lib/pulls?q=is%3Apr%20is%3Amerged%20author%3Aocto"><b>2</b></a><br><sub>merged</sub></td>',
      "</tr>",
      "</table>",
    ]);
  });
});

describe("activity", () => {
  const repos = [repo("app")];
  const data = {
    repos,
    snapshots: [
      snapshot(2024),
      snapshot(2025, { public: 3, private: 1415 }),
      snapshot(2026, {
        public: 4069,
        private: 10584,
        repos,
        activity: [activity("octo/app", { commits: 3897, prs: 114 })],
        merged: [pr("big/lib", 1, "2026-11-01T00:00:00Z")],
      }),
    ],
  };

  test("two themed cards, and the numbers again as a table", () => {
    const { lines } = section("activity", { privateContributions: true }, data);
    expect(lines).toEqual([
      ...rows(
        [
          shown(
            "assets/year",
            "14,653 contributions in 2026: 4,069 public and 10,584 private. 3,897 public commits, 114 public pull requests, 1 new repository, 1 pull request merged upstream.",
            1100,
          ),
          shown(
            "assets/history",
            "Contributions by year, 2024 to 2026. 14,653 in 2026, 4,069 of them public. The numbers of every year are in the table below.",
            1100,
          ),
        ],
        1100,
      ),
      "",
      "<details>",
      "<summary>Contributions by year, as a table</summary>",
      "",
      "| Year | Public | Private | Total |",
      "| :-- | --: | --: | --: |",
      "| 2026 | 4,069 | 10,584 | 14,653 |",
      "| 2025 | 3 | 1,415 | 1,418 |",
      "",
      "</details>",
    ]);
  });

  test("without the table, the card of the years says the numbers itself", () => {
    const options = {
      privateContributions: true,
      sections: { activity: { table: false } },
    };
    const text = section("activity", options, data).lines.join("\n");
    expect(text).not.toContain("<details>");
    expect(text).not.toContain("table");
    expect(text).toContain(
      'alt="Contributions by year, 2024 to 2026: 0 in 2024; 1,418 in 2025, 3 of them public; 14,653 in 2026, 4,069 of them public."',
    );
  });

  test("without private contributions there is nothing about them", () => {
    const snapshots = data.snapshots.map((s) => ({
      ...s,
      totals: { ...s.totals, private: 0 },
    }));
    const text = section("activity", {}, { ...data, snapshots }).lines.join("\n");
    expect(text).not.toContain("rivate");
    expect(text).toContain("| 2026 | 4,069 |");
  });

  test("the cards of the config, in its order", () => {
    const cards = { sections: { activity: { cards: ["repos", "year"] } } };
    const images = section("activity", cards, data).lines.filter((l) => l.includes("<picture"));
    expect(images.map((line) => /<img src="([^"]+)"/.exec(line)?.[1])).toEqual([
      "assets/repos-light.svg",
      "assets/year-light.svg",
    ]);
  });

  test("a card that cannot be drawn is skipped, with a warning", () => {
    const cards = { sections: { activity: { cards: ["heatmap", "year"] } } };
    const { lines, warnings } = section("activity", cards, data);
    expect(lines.filter((line) => line.includes("<picture"))).toHaveLength(1);
    expect(warnings).toContainEqual(expect.stringContaining('the "heatmap" card'));
  });

  test("no cards, no paragraph for them", () => {
    const none = { sections: { activity: { cards: [] } } };
    expect(section("activity", none, data).lines[0]).toBe("");
  });
});

describe("sections as images", () => {
  const repos = [
    repo("agent", { pushedAt: "2026-12-06T00:00:00Z", stargazerCount: 8 }),
    repo("notes", { pushedAt: "2026-12-05T00:00:00Z" }),
  ];
  const merged = [
    pr("big/lib", 2, "2026-11-02T00:00:00Z"),
    pr("big/lib", 1, "2026-11-01T00:00:00Z"),
  ];
  const data = { repos, snapshots: [], merged };
  const style = { style: "images" };

  test("recent: a linked card per repository", () => {
    const { lines } = section("recent", { sections: { recent: style } }, data);
    expect(lines).toEqual([
      "### Recently active",
      "",
      ...rows(
        [
          shown(
            "assets/recent/octo--agent",
            "agent: About agent. TypeScript. 8 stars. Pushed Dec 6.",
            1100,
            "https://github.com/octo/agent",
          ),
          shown(
            "assets/recent/octo--notes",
            "notes: About notes. TypeScript. Pushed Dec 5.",
            1100,
            "https://github.com/octo/notes",
          ),
        ],
        1100,
      ),
    ]);
  });

  test("contributions: a card per project, linked to what was merged", () => {
    const { lines } = section("contributions", { sections: { contributions: style } }, data);
    expect(lines).toEqual([
      "### Merged upstream",
      "",
      ...rows(
        [
          shown(
            "assets/upstream/big--lib",
            "big/lib, 100 stars: 2 pull requests merged, the latest &quot;Fix 2&quot;.",
            1100,
            "https://github.com/big/lib/pulls?q=is%3Apr%20is%3Amerged%20author%3Aocto",
          ),
        ],
        1100,
      ),
    ]);
  });

  test("nothing to show leaves the section empty", () => {
    const empty = { repos: [], snapshots: [], merged: [] };
    expect(section("recent", { sections: { recent: style } }, empty).lines).toEqual([]);
    expect(section("contributions", { sections: { contributions: style } }, empty).lines).toEqual(
      [],
    );
  });
});
