import { describe, expect, test } from "bun:test";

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
} from "../src/cards/activity.tsx";
import { renderCard } from "../src/cards/frame.tsx";
import {
  activityCards,
  buildAssets,
  DIAL_RINGS,
  gallery,
  issueCards,
  languageDotPath,
  picture,
  QUIET_YEAR,
  recentCards,
  reviewCards,
  shareCards,
  SIZES,
  upstreamCards,
} from "../src/cards/index.ts";
import { repoCard } from "../src/cards/rows.tsx";
import { STYLES } from "../src/cards/styles.ts";
import { THEMES } from "../src/cards/theme.ts";
import { ACTIVITY_CARDS } from "../src/config.ts";
import { slug } from "../src/format.ts";
import { lastDays, records, versus, type YearStats } from "../src/stats.ts";
import { activity, config, issue, NOW, pr, repo, snapshot } from "./fixtures.ts";

const [light, dark] = THEMES;

const render = (card: Drawn, theme = light) =>
  renderCard(card.node, {
    className: card.name,
    ...SIZES.activity,
    theme,
    label: card.label,
  });

/** The markup of a card, without its styles. */
const markup = (svg: string) => svg.slice(svg.indexOf("]]></style>"));

/**
 * Whether the text would be read as XML: an SVG that is not is a broken image.
 * Tags balance, attributes are quoted, and no `&` stands alone.
 */
function wellFormed(svg: string): boolean {
  const text = svg.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "");
  if (/&(?!(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i.test(text)) return false;
  const open: string[] = [];
  for (const [tag, closing, name, attributes = "", empty] of text.matchAll(
    /<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g,
  )) {
    if (!tag || attributes === undefined) return false;
    if (closing) {
      if (open.pop() !== name) return false;
    } else if (!empty) {
      open.push(name as string);
    }
  }
  // Anything that looks like a tag and was not matched above is malformed.
  const tags = text.match(/<[^>]*>/g)?.length ?? 0;
  const matched = [...text.matchAll(/<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)].length;
  return open.length === 0 && tags === matched;
}

const stats: YearStats = {
  year: 2026,
  public: 4069,
  private: 10584,
  total: 14653,
  commits: 3897,
  prs: 114,
  newRepos: 13,
  mergedUpstream: 17,
};

const totals = [
  { year: 2023, public: 0, private: 1571 },
  { year: 2024, public: 5, private: 1868 },
  { year: 2025, public: 3, private: 1415 },
  { year: 2026, public: 4069, private: 10584 },
];

/** A year of days: quiet, with one busy week in March and nothing yet in late December. */
const days = Array.from({ length: 365 }, (_, i) => (i >= 341 ? 0 : i >= 63 && i < 70 ? 40 : i % 3));

const repos = [
  repo("app", {
    createdAt: "2026-03-01T00:00:00Z",
    pushedAt: "2026-12-06T00:00:00Z",
    language: "Rust",
    languageColor: "#dea584",
    stargazerCount: 8,
    description: "Drives `adb` & more <fast>",
  }),
  repo("site", {
    createdAt: "2026-11-30T00:00:00Z",
    pushedAt: "2026-12-05T00:00:00Z",
  }),
  repo("old", {
    createdAt: "2019-03-01T00:00:00Z",
    isArchived: true,
    language: "C++",
    languageColor: "#f34b7d",
  }),
];

const merged = [
  pr("big/lib", 2, "2026-11-02T00:00:00Z", {
    title: "Fix `parse` of <a>",
    stars: 28000,
  }),
  pr("big/lib", 1, "2026-11-01T00:00:00Z"),
  pr("small/tool", 7, "2026-10-01T00:00:00Z"),
];

const options = { privateContributions: true };
const snapshots = totals.map((t) =>
  snapshot(
    t.year,
    {
      public: t.public,
      private: t.private,
      repos,
      days: t.year === 2026 ? days : days.map((n) => (n > 2 ? 3 : n)),
      activity:
        t.year === 2026
          ? [
              activity("octo/app", { commits: 3000, prs: 100 }),
              activity("octo/site", { commits: 897, prs: 14 }),
            ]
          : [],
      merged: t.year === 2026 ? merged : [],
    },
    options,
  ),
);

const avatar = "data:image/png;base64,AAAA";
const commits = {
  "octo/app": ["2026-03-05T10:00:00Z", "2026-03-05T10:30:00Z", "2026-06-01T23:30:00Z"],
  "octo/site": ["2025-12-31T23:59:00Z"],
};
const data = {
  repos,
  snapshots,
  merged,
  avatars: { "https://avatars.example.test/big?s=80&v=4": avatar },
  commits,
};

const everyCard = config({
  ...options,
  sections: {
    activity: { cards: [...ACTIVITY_CARDS] },
    recent: { show: ["description", "language", "stars", "pushed", "weeks"] },
  },
});

describe("every card", () => {
  const { placed } = activityCards(everyCard, data, NOW);
  const rows = [...recentCards(everyCard, data, NOW), ...upstreamCards(everyCard, data)];
  const all = [...placed, ...rows];

  test("there is one of each", () => {
    expect(placed.map((card) => card.name)).toEqual([...ACTIVITY_CARDS]);
    expect(rows.map((card) => card.name)).toEqual(["repo", "repo", "row", "row"]);
  });

  test("is an image a browser can read, with every number in place", () => {
    for (const card of all) {
      const svg = render(card);
      expect([card.name, wellFormed(svg)]).toEqual([card.name, true]);
      expect([card.name, /NaN|undefined|Infinity/.test(svg)]).toEqual([card.name, false]);
      expect(svg).toStartWith('<svg xmlns="http://www.w3.org/2000/svg" width="400"');
    }
  });

  test("says what it shows to whoever cannot see it", () => {
    for (const card of all) {
      expect(card.label.length).toBeGreaterThan(20);
      expect(render(card)).toContain("<title>");
    }
  });

  test("differs between the themes only in its colours", () => {
    const strip = (svg: string) => svg.replace(/#[0-9a-f]{6}\b|color-scheme: \w+/g, "#");
    for (const card of all) {
      expect(render(card, dark)).not.toBe(render(card, light));
      // The colours of languages are in the markup, and the same in both.
      expect(strip(render(card, dark))).toBe(strip(render(card, light)));
    }
  });

  describe("the large numbers", () => {
    const face =
      /@font-face \{ font-family: "Card Figures"; font-weight: 400; src: url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\) format\("woff2"\); \}/g;
    const large =
      /(?:class="figure"|data-slot="(?:stat|treemap)-value"|data-slot="dial-hole"><b|class="count"><b)>([^<]*)</g;
    const carrying = all.filter((card) => render(card).includes("@font-face"));

    test("bring their font, once, to the cards that have them and to no other", () => {
      const names = [...new Set(carrying.map((card) => card.name))].sort();
      expect(names).toEqual(["dial", "records", "row", "streak", "treemap", "versus", "year"]);
      for (const card of all) {
        const svg = render(card);
        const faces = [...svg.matchAll(face)];
        expect([card.name, faces.length]).toEqual([
          card.name,
          svg.includes("var(--serif)") ? 1 : 0,
        ]);
        for (const [, data] of faces) {
          expect(
            Buffer.from(data as string, "base64")
              .subarray(0, 4)
              .toString(),
          ).toBe("wOF2");
        }
      }
    });

    // The font holds the digits and what goes between them, and nothing else.
    test("are written with what the font holds", () => {
      for (const card of carrying) {
        const texts = [...markup(render(card)).matchAll(large)].map((m) => m[1] as string);
        expect(texts.length).toBeGreaterThan(0);
        expect([card.name, texts.filter((text) => !/^[\d,.: ]*$/.test(text))]).toEqual([
          card.name,
          [],
        ]);
      }
    });
  });

  // WebKit paints these in the wrong place once an HTML-in-SVG image is scaled,
  // which is how every phone shows a card.
  describe("has nothing WebKit misplaces", () => {
    const risky = /(?<![-\w])(position|opacity|transform|filter)\s*:(?!\s*static\b)/;

    test("in the cards' own styles", () => {
      const rules = STYLES.split("}").filter((rule) => risky.test(rule));
      expect(rules).toEqual([]);
    });

    test("in the markup", () => {
      for (const card of all) {
        const styles = [...markup(render(card)).matchAll(/style="([^"]*)"/g)].map((m) => m[1]);
        expect(styles.filter((style) => risky.test(style ?? ""))).toEqual([]);
      }
    });

    test("in what ui-sdk gives the parts in use, unless the card puts it back", () => {
      for (const card of all) {
        const svg = render(card);
        const layer = svg.slice(svg.indexOf("@layer ui-sdk"), svg.indexOf("\n.card {"));
        for (const rule of layer.split("\n").filter((line) => risky.test(line))) {
          expect(rule).toMatch(/\bposition: (relative|absolute)/);
          expect(rule).not.toMatch(/(?<![-\w])(opacity|transform|filter)\s*:/);
          const slots = [...rule.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1] as string);
          const used = slots.filter((slot) => markup(svg).includes(`data-slot="${slot}"`));
          for (const slot of used) {
            expect(STYLES).toMatch(new RegExp(`\\[data-slot="${slot}"\\] \\{ position: static;`));
          }
        }
      }
    });
  });
});

describe("yearCard", () => {
  const svg = markup(render(yearCard(stats, true)));

  test("the total, the split, and the four numbers", () => {
    expect(svg).toContain('<div class="figure">14,653</div>');
    expect(svg).toContain("Public<b>4,069</b>");
    expect(svg).toContain("Private<b>10,584</b>");
    for (const value of ["3,897", "114", "13", "17"]) {
      expect(svg).toContain(`<b data-slot="stat-value">${value}</b>`);
    }
    expect(svg).not.toContain("data-trend");
  });

  test("the bar is cut in two, each part as long as its share", () => {
    expect(svg).toContain('aria-label="4,069 public, 10,584 private" data-slot="segmented-meter"');
    expect(svg).toContain(
      'style="--segmented-meter-value:4069;--segmented-meter-share:27.77%;--segmented-meter-color:var(--public)"',
    );
    expect(svg).toContain("--segmented-meter-value:10584;--segmented-meter-share:72.23%");
  });

  test("a part at zero is marked, and leaves no gap in the bar", () => {
    const whole = markup(render(yearCard({ ...stats, public: 0, total: stats.private }, true)));
    expect(whole.match(/data-empty=""/g)).toHaveLength(1);
    expect(svg).not.toContain("data-empty");
    expect(STYLES).toContain(
      '[data-slot="segmented-meter-segment"][data-empty] { display: none; }',
    );
  });

  test("without private contributions there is no bar and no legend", () => {
    const open = markup(render(yearCard({ ...stats, private: 0, total: stats.public }, false)));
    expect(open).not.toContain("Private");
    expect(open).not.toContain("meter");
    expect(open).toContain('<div class="figure">4,069</div>');
  });
});

describe("historyCard", () => {
  const svg = markup(render(historyCard(totals, true)));
  const sizes = (series: string) =>
    [
      ...svg.matchAll(
        new RegExp(`data-series="${series}" style="--column-chart-size:([^;"]+)`, "g"),
      ),
    ].map((m) => m[1]);
  const tick = (label: string) => `<span data-slot="column-chart-tick">${label}</span>`;

  test("a column per year and a segment per part, in proportion to the top of the axis", () => {
    expect(svg.match(/data-slot="column-chart-column"/g)).toHaveLength(4);
    expect(sizes("public")).toEqual(["0.03%", "0.02%", "27.13%"]);
    expect(sizes("private")).toEqual(["10.47%", "12.45%", "9.43%", "70.56%"]);
    expect(svg).toContain('data-slot="column-chart-plot" style="--column-chart-steps:3"');
  });

  test("only the tallest column carries its number", () => {
    expect(svg).toContain('data-highlighted=""><span data-slot="column-chart-label">14,653</span>');
    expect(svg.match(/data-slot="column-chart-label"/g)).toHaveLength(1);
    expect(svg).not.toContain("1,873");
  });

  test("the axis is in thousands once it reaches ten of them", () => {
    for (const label of ["0", "5K", "10K", "15K"]) expect(svg).toContain(tick(label));
    expect(markup(render(historyCard(totals.slice(0, 3), true)))).toContain(tick("1,000"));
  });

  test("every other year is named, the last one always", () => {
    expect(svg).toContain("<span>2026</span>");
    expect(svg).toContain("<span>2024</span>");
    expect(svg).not.toContain("<span>2025</span>");
  });

  test("one series needs no legend", () => {
    const one = markup(
      render(
        historyCard(
          totals.map((t) => ({ ...t, private: 0 })),
          false,
        ),
      ),
    );
    expect(one).not.toContain("Private");
    expect(one).not.toContain('data-series="private"');
  });

  test("nothing to show is still a drawing", () => {
    expect(wellFormed(render(historyCard([], true)))).toBe(true);
    expect(wellFormed(render(historyCard([{ year: 2026, public: 0, private: 0 }], true)))).toBe(
      true,
    );
  });
});

describe("the cards of the days", () => {
  test("the heatmap has a row per year and a cell per week, shaded by its count", () => {
    const card = heatmapCard(
      [
        { year: 2025, days: days.map(() => 0) },
        { year: 2026, days },
      ],
      NOW,
    );
    const svg = markup(render(card as Drawn));
    const [legend = "", ...rows] = svg.split('data-slot="heatmap-row"');
    const cells = (row: string) =>
      [...row.matchAll(/data-slot="heatmap-cell" data-(?:level="(\d)"|pending)/g)].map(
        (m) => m[1] ?? "pending",
      );
    expect(rows).toHaveLength(2);
    expect(cells(rows[0] ?? "")).toEqual(Array.from({ length: 53 }, () => "0"));
    const year = cells(rows[1] ?? "");
    expect(year).toHaveLength(53);
    // 7 days of 0, 1 and 2 make 6 or 8; the busy week makes 280; December 8 on has not come.
    expect(year.slice(0, 2)).toEqual(["1", "1"]);
    expect(year[9]).toBe("4");
    expect(year.slice(49)).toEqual(["pending", "pending", "pending", "pending"]);
    // The legend shows every shade, whatever the counts.
    expect(cells(legend)).toEqual(["0", "1", "2", "3", "4", "5"]);
    expect(svg).toContain("Week by week since 2025");
    // Without the count of the year, which grows every day while no cell changes.
    expect(card?.label).toBe(
      "Contributions week by week, 2025 to 2026, as a grid with a row per year and a darker cell for a busier week. The busiest year is 2026.",
    );
  });

  test("years without days are left out, and none of them is no card", () => {
    expect(heatmapCard([{ year: 2025, days: [] }], NOW)).toBeNull();
    const card = heatmapCard(
      [
        { year: 2025, days: [] },
        { year: 2026, days },
      ],
      NOW,
    );
    expect(card?.label).toStartWith("Contributions week by week, 2026 to 2026");
  });

  test("the skyline marks its tallest week and names it", () => {
    const card = skylineCard(2026, days, NOW) as Drawn;
    const svg = markup(render(card));
    expect(svg.match(/data-slot="column-chart-column"/g)).toHaveLength(53);
    expect(svg.match(/data-highlighted=""/g)).toHaveLength(1);
    expect(svg).toContain('data-highlighted="" style="--column-chart-size:100%"');
    // The weeks to come are columns too, with nothing in them.
    expect(svg.match(/data-empty="" style="--column-chart-size:0%"/g)).toHaveLength(4);
    expect(svg).toContain("Peak <b>280</b> in the week of Mar 5");
    expect(card.label).toBe(
      "Contributions in 2026, week by week. The busiest week began on Mar 5, with 280 contributions.",
    );
  });

  test("the rhythm gives each day of the week its share", () => {
    const card = rhythmCard(2026, [10, 10, 40, 10, 10, 10, 10]) as Drawn;
    const svg = markup(render(card));
    expect(svg).toContain(
      'data-highlighted=""><span data-slot="column-chart-label">40%</span><i data-slot="column-chart-segment" style="--column-chart-size:82%">',
    );
    expect(svg.match(/--column-chart-size:20\.5%/g)).toHaveLength(6);
    expect(card.label).toContain("Wed 40%");
  });

  test("the records", () => {
    const card = recordsCard(2026, records(2026, days, NOW)) as Drawn;
    expect(card.label).toBe(
      "Records of 2026. Best day: 40 contributions on Mar 5. Longest streak: 11 days, Mar 3 to Mar 13. Busiest week: 280 contributions, from Mar 5. Active on 230 of 341 days.",
    );
    const svg = markup(render(card));
    expect(svg).toContain('aria-valuenow="230"');
    expect(svg).toContain('aria-valuemax="341"');
    expect(svg.match(/data-slot="stat"/g)).toHaveLength(4);
    expect(svg).toContain(
      '<span data-slot="stat-label">Best day</span><b data-slot="stat-value">40</b><span data-slot="stat-note">Mar 5</span>',
    );
  });

  test("a year with nothing in it has none of them", () => {
    const empty = days.map(() => 0);
    expect(skylineCard(2026, empty, NOW)).toBeNull();
    expect(rhythmCard(2026, [0, 0, 0, 0, 0, 0, 0])).toBeNull();
    expect(recordsCard(2026, records(2026, empty, NOW))).toBeNull();
  });
});

describe("reposCard", () => {
  const card = reposCard(2026, [
    { label: "app", url: "https://github.com/octo/app", commits: 3000 },
    { label: "site", url: "https://github.com/octo/site", commits: 897 },
  ]) as Drawn;
  const svg = markup(render(card));

  test("a meter per repository, against the first one", () => {
    expect(svg.match(/role="meter"/g)).toHaveLength(2);
    expect(svg).toContain('aria-valuetext="3,000"');
    expect(svg).toMatch(
      /aria-valuenow="897"[^>]*>.*?<span data-slot="meter-label"[^>]*>site<\/span>/,
    );
    expect(svg).toMatch(/width:29\.9%/);
  });

  test("no commits, no card", () => {
    expect(reposCard(2026, [])).toBeNull();
  });
});

describe("languagesCard", () => {
  const card = languagesCard(2026, [
    { name: "Rust", color: "#dea584", commits: 3000 },
    { name: "TypeScript", color: "#3178c6", commits: 890 },
    { name: "Other", color: null, commits: 7 },
  ]) as Drawn;
  const svg = markup(render(card));

  test("a part of the bar per language, as wide as its commits", () => {
    expect(svg).toContain(
      'style="--segmented-meter-value:3000;--segmented-meter-share:76.98%;--segmented-meter-color:#dea584"',
    );
    expect(svg).toContain('style="--segmented-meter-value:7;--segmented-meter-share:0.18%"');
  });

  test("shares add up for a reader, and a sliver is not called nothing", () => {
    expect(card.label).toBe(
      "Public commits in 2026 by the language of their repository: Rust 77%, TypeScript 23%, Other <1%.",
    );
    expect(svg).toContain("<b>&lt;1%</b>");
  });
});

describe("spansCard", () => {
  const spans = [
    { name: "app", from: 59, to: 339 },
    { name: "site", from: 333, to: 338 },
    { name: "today", from: 340, to: 340 },
  ];
  const svg = markup(render(spansCard(2026, spans) as Drawn));

  test("a row per repository, placed on the year", () => {
    expect(svg.match(/data-slot="waterfall-row"/g)).toHaveLength(3);
    expect(svg).toMatch(/--waterfall-start:16\.16\d*%;--waterfall-size:76\.98\d*%/);
    expect(svg).toContain('aria-label="Mar 1 to Dec 6"');
  });

  test("past the limit, the longest-lived stay, in the order they were created", () => {
    const card = spansCard(2026, spans, 2) as Drawn;
    expect(card.label).toBe("3 repositories created in 2026: app from Mar 1, site from Nov 30.");
  });
});

describe("versusCard", () => {
  const card = versusCard({
    year: 2026,
    upTo: new Date("2025-12-07T00:00:00Z"),
    stats: [
      { label: "Contributions", value: 300, previous: 100 },
      { label: "Active days", value: 50, previous: 50 },
      { label: "New repos", value: 2, previous: 0 },
      { label: "Merged upstream", value: 1, previous: 4 },
    ],
  }) as Drawn;
  const svg = markup(render(card));
  const change = (trend: string, text: string) =>
    `<span data-slot="stat-change" data-trend="${trend}">${text}</span>`;

  test("each number says which way it went, and from where", () => {
    expect(svg.match(/data-slot="stat" data-trend/g)).toHaveLength(4);
    expect(svg).toContain(`${change("up", "3×")}from 100`);
    expect(svg).toContain(`${change("up", "up")}from 0`);
    expect(svg).toContain(`${change("down", "75%")}from 4`);
  });

  test("a number that did not move says so, once", () => {
    expect(svg).toContain(`${change("flat", "the same")}</span>`);
  });

  test("the comparison is spelled out for a reader", () => {
    expect(svg).toContain("against 2025 by Dec 7");
    expect(card.label).toBe(
      "2026 so far, against 2025 by Dec 7. Contributions: 300, up from 100 then. Active days: 50, the same as then. New repos: 2, up from 0 then. Merged upstream: 1, down from 4 then.",
    );
  });

  test("is drawn from the days of both years, and not without them", () => {
    expect(versusCard(versus(data, NOW))?.name).toBe("versus");
    expect(versusCard(versus({ ...data, snapshots: snapshots.slice(-1) }, NOW))).toBeNull();
  });
});

describe("treemapCard", () => {
  const list = [3000, 600, 200, 60, 20, 10].map((count, i) => ({
    label: `repo-${i + 1}`,
    url: `https://github.com/octo/repo-${i + 1}`,
    commits: count,
  }));
  const card = treemapCard(2026, list) as Drawn;
  const svg = markup(render(card));

  test("a box per repository, weighed by its commits", () => {
    expect(svg.match(/data-slot="treemap-leaf"/g)).toHaveLength(6);
    expect(svg).toContain('style="--treemap-value:3000;--treemap-share:100%"');
    expect(svg).toContain('style="--treemap-value:600;--treemap-share:20%"');
    expect(svg).toContain("<b>3,890</b> across 6 repositories");
  });

  test("a box with room carries its name and number, a small one neither", () => {
    expect(svg).toContain(
      '<span data-slot="treemap-label">repo-1</span><b data-slot="treemap-value">3,000</b>',
    );
    expect(svg).not.toContain("repo-6</span>");
    expect(svg).toMatch(/class="bare" data-slot="treemap-leaf" style="--treemap-value:10;/);
    expect(card.label).toContain("repo-6 10");
  });

  test("past the limit, the rest share a box", () => {
    const few = treemapCard(2026, list, 3) as Drawn;
    expect(markup(render(few)).match(/data-slot="treemap-leaf"/g)).toHaveLength(4);
    expect(few.label).toEndWith("repo-3 200, 3 more 90.");
  });

  test("no commits, no card", () => {
    expect(treemapCard(2026, [])).toBeNull();
  });
});

describe("streakCard", () => {
  // Quiet, then a gap, then five days in a row, and nothing yet today.
  const values = [1, 0, 0, 2, 9, 20, 50, 120, 0];
  const card = streakCard({
    from: new Date("2026-11-29T00:00:00Z"),
    values,
  }) as Drawn;
  const svg = markup(render(card));

  test("a mark per day, shaded by its count", () => {
    const levels = [...svg.matchAll(/data-slot="streak-day" data-level="(\d)"/g)].map((m) => m[1]);
    expect(levels).toEqual(["1", "0", "0", "1", "2", "3", "4", "5", "0"]);
    expect(svg.match(/data-today=""/g)).toHaveLength(1);
  });

  test("the run that is still going stands out, and today does not break it yet", () => {
    expect(svg.match(/data-current=""/g)).toHaveLength(5);
    expect(svg).toContain('<div class="figure">5 <small>days in a row</small></div>');
    expect(card.label).toBe(
      "The last 9 days, from Nov 29: 6 days with a contribution, and 5 days in a row up to today.",
    );
  });

  test("is drawn from the days up to today", () => {
    const drawn = streakCard(lastDays(data, NOW, 30)) as Drawn;
    expect(markup(render(drawn)).match(/data-slot="streak-day"/g)).toHaveLength(30);
    expect(streakCard(lastDays({ ...data, snapshots: [] }, NOW, 30))).toBeNull();
  });
});

describe("dialCard", () => {
  const list = [
    {
      label: "app",
      url: "https://github.com/octo/app",
      commits: 3000,
      span: { from: 59, to: 339 },
    },
    {
      label: "site",
      url: "https://github.com/octo/site",
      commits: 897,
      span: { from: 340, to: 340 },
    },
    {
      label: "big/lib",
      url: "https://github.com/big/lib",
      commits: 3,
      span: null,
    },
  ];
  const card = dialCard(2026, list, 3900) as Drawn;
  const svg = markup(render(card));
  const arcs = [...svg.matchAll(/var\(--dial-fill\) ([\d.]+)deg ([\d.]+)deg/g)].map((m) => [
    m[1],
    m[2],
  ]);

  test("a ring per repository, each inside the one before, around the hole", () => {
    expect(svg.match(/data-slot="dial-ring"/g)).toHaveLength(3);
    expect(svg).toMatch(
      /(<div [^>]*data-slot="dial-ring"[^>]*>){3}<div data-slot="dial-hole"><b>3,900<\/b><span>commits<\/span><\/div>(<\/div>){3}/,
    );
  });

  test("an arc from the day a repository was created to its latest push", () => {
    // March 1 to December 6 of a year of 365 days.
    expect(arcs[0]).toEqual(["58.19", "335.34"]);
    // One day would be under a degree: it is drawn with five.
    expect(arcs[1]).toEqual(["335.34", "340.34"]);
  });

  test("the repositories without a ring are one more row, and one more thing said", () => {
    const more = dialCard(2026, list, 3920, { repos: 5, commits: 20 }) as Drawn;
    const drawn = markup(render(more));
    expect(drawn.match(/data-slot="dial-ring"/g)).toHaveLength(3);
    expect(drawn.match(/role="meter"/g)).toHaveLength(4);
    const labels = [...drawn.matchAll(/data-slot="meter-label"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(labels).toEqual(["app", "site", "big/lib", "5 more"]);
    expect(drawn).toMatch(
      /class="rest"[^>]*aria-valuenow="20"|aria-valuenow="20"[^>]*class="rest"/,
    );
    expect(more.label).toEndWith("; big/lib 3; and 5 more repositories with 20 commits.");
    expect(svg).not.toContain("more");
    expect(card.label).not.toContain("more");
  });

  test("a repository that is someone else's has a ring without an arc", () => {
    expect(arcs).toHaveLength(2);
    expect(svg.match(/data-slot="dial-ring" data-empty=""/g)).toHaveLength(1);
  });

  // Safari draws a repeated one again on the far side of the ring, as a speck.
  test("the gradient of a ring does not repeat", () => {
    expect(render(card)).toContain("background: var(--dial-arc, var(--dial-track)) no-repeat");
  });

  test("the initial of each month where it starts, January at the top", () => {
    const ticks = [
      ...svg.matchAll(/--dial-x:\s*([-\d.]+);\s*--dial-y:\s*([-\d.]+)[^>]*>(\w)</g),
    ].map((m) => [m[3], Number(m[1]), Number(m[2])]);
    expect(ticks.map(([initial]) => initial).join("")).toBe("JFMAMJJASOND");
    expect(ticks[0]).toEqual(["J", 0, -1]);
    // April 1 is day 90 of 365, all but a quarter of the way around.
    expect(ticks[3]).toEqual(["A", 1, -0.02]);
  });

  test("a ring and its meter share a colour, and no two rings do", () => {
    const series = (slot: string) =>
      [...svg.matchAll(new RegExp(`<div[^>]*data-slot="${slot}"[^>]*>`, "g"))].map(
        ([tag]) => /data-series="(\d)"/.exec(tag)?.[1],
      );
    expect(series("dial-ring")).toEqual(["1", "2", "3"]);
    expect(series("meter")).toEqual(["1", "2", "3"]);
    for (const theme of THEMES) expect(new Set(theme.series).size).toBe(DIAL_RINGS);
  });

  test("a repository of an organization goes by its name, one of others keeps its owner", () => {
    const mine = { ...(list[0] as (typeof list)[0]), label: "acme/spec" };
    const both = dialCard(2026, [mine, list[2] as (typeof list)[0]], 3003) as Drawn;
    const labels = [...markup(render(both)).matchAll(/data-slot="meter-label"[^>]*>([^<]+)</g)];
    expect(labels.map((m) => m[1])).toEqual(["spec", "big/lib"]);
    expect(both.label).toContain("acme/spec 3,000");
  });

  test("the commits are meters beside it, in the order of the rings", () => {
    expect(svg.match(/role="meter"/g)).toHaveLength(3);
    const labels = [...svg.matchAll(/data-slot="meter-label"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(labels).toEqual(["app", "site", "big/lib"]);
    expect(card.label).toBe(
      "Public commits in 2026, 3,900 in all, by repository, with the days each one was worked on, from the day it was created to its latest push: app 3,000, Mar 1 to Dec 6; site 897, Dec 7 to Dec 7; big/lib 3.",
    );
  });

  test("is drawn from the snapshot alone, and not without commits", () => {
    const cards = config({ sections: { activity: { cards: ["dial"] } } });
    const { placed } = activityCards(cards, { ...data, commits: undefined }, NOW);
    expect(placed[0]?.label).toContain("app 3,000, Mar 1 to Dec 6; site 897, Nov 30 to Dec 5.");
    expect(dialCard(2026, [], 0)).toBeNull();
  });
});

describe("repoCard", () => {
  const [first, second] = recentCards(everyCard, data, NOW);

  test("the name, what it is, and the small print", () => {
    const svg = markup(render(first as Drawn));
    expect(svg).toContain("<b>app</b><span>★ 8</span>");
    expect(svg).toContain("<p>Drives <code>adb</code> &amp; more &lt;fast&gt;</p>");
    expect(svg).toContain('<i style="background:#dea584"></i><span>Rust</span>');
    expect(svg).toContain("<span>Pushed Dec 6</span>");
    expect(svg).toContain("<em>3,000 commits in 2026</em>");
  });

  test("its weeks as a sparkline, when asked for and known", () => {
    const svg = markup(render(first as Drawn));
    expect(svg).toContain('aria-label="Commits per week in 2026" data-slot="sparkline"');
    expect(svg.match(/data-slot="sparkline-point"/g)).toHaveLength(53);
    // Two commits in the week of March 5, one in the week of June 1.
    expect(svg.match(/data-peak="" style="--sparkline-size:100%"/g)).toHaveLength(1);
    expect(svg.match(/style="--sparkline-size:50%"/g)).toHaveLength(1);
    expect(svg.match(/data-empty=""/g)).toHaveLength(51);
    // No commit of this year is known for the second one.
    expect(markup(render(second as Drawn))).not.toContain("sparkline");
    const [plain] = recentCards(config(options), data, NOW);
    expect(markup(render(plain as Drawn))).not.toContain("sparkline");
  });

  test("links to the repository, and is named after it", () => {
    expect(first).toMatchObject({
      file: "assets/recent/octo--app",
      href: "https://github.com/octo/app",
    });
    expect(second).toMatchObject({
      file: "assets/recent/octo--site",
      href: "https://github.com/octo/site",
    });
  });

  // Named by place, a push to the last repository rewrote every card before it.
  test("keeps its file when the order changes", () => {
    const pushed = repos.map((r) =>
      r.name === "site"
        ? { ...r, nameWithOwner: "Octo/Site", pushedAt: "2026-12-08T00:00:00Z" }
        : r,
    );
    const files = recentCards(everyCard, { ...data, repos: pushed }, NOW).map((card) => card.file);
    expect(files.slice(0, 2)).toEqual(["assets/recent/octo--site", "assets/recent/octo--app"]);
  });

  test("shows only what the config asks for", () => {
    const bare = repoCard(repos[0] as (typeof repos)[number], {
      label: "app",
      show: [],
      commits: 0,
      year: 2026,
      now: NOW,
    });
    expect(markup(render(bare))).toContain(
      '<div class="name"><b>app</b></div><div class="meta"></div>',
    );
    expect(bare.label).toBe("app");
  });
});

describe("upstreamCard", () => {
  const [first, second] = upstreamCards(everyCard, data);

  test("the project, its latest pull request, and how many were merged", () => {
    const svg = markup(render(first as Drawn));
    expect(svg).toContain("<b>big/lib</b><span>★ 28k</span>");
    expect(svg).toContain("<p>Fix <code>parse</code> of &lt;a&gt;</p>");
    expect(svg).toContain('<div class="count"><b>2</b><span>merged</span></div>');
  });

  test("the avatar travels inside the card, and a missing one is left out", () => {
    expect(markup(render(first as Drawn))).toContain(
      `<span data-slot="avatar" data-loading-status="idle"><img data-slot="avatar-image" src="${avatar}" alt=""/></span>`,
    );
    expect(markup(render(second as Drawn))).not.toContain("avatar");
  });

  test("or the issues filed, and how many were closed as completed", () => {
    const filed = [
      issue("big/lib", 9, "2026-11-20T00:00:00Z", {
        title: "Leak",
        stars: 28000,
      }),
      issue("big/lib", 4, "2026-10-01T00:00:00Z", {
        stars: 28000,
        completed: true,
      }),
    ];
    const [card] = issueCards(config({ sections: { issues: { style: "images" } } }), {
      ...data,
      filed,
    });
    expect(markup(render(card as Drawn))).toContain(
      '<div class="count"><b>2</b><span>filed</span></div>',
    );
    expect(card?.label).toBe(
      'big/lib, 28 thousand stars: 2 issues filed, 1 of them closed as completed, the latest "Leak".',
    );
    expect(card).toMatchObject({
      file: "assets/issues/big--lib",
      href: "https://github.com/big/lib/issues?q=is%3Aissue%20author%3Aocto",
    });
  });

  test("says the stars as the card shows them", () => {
    expect(first?.label).toBe(
      'big/lib, 28 thousand stars: 2 pull requests merged, the latest "Fix `parse` of <a>".',
    );
  });

  test("links to the merged pull requests, and is named after the project", () => {
    expect(first?.href).toBe(
      "https://github.com/big/lib/pulls?q=is%3Apr%20is%3Amerged%20author%3Aocto",
    );
    expect([first?.file, second?.file]).toEqual([
      "assets/upstream/big--lib",
      "assets/upstream/small--tool",
    ]);
  });

  test("as many projects as the limit, and all of them when it is 0", () => {
    const limited = (limit: number) =>
      upstreamCards(config({ sections: { contributions: { limit } } }), data);
    expect(limited(1)).toHaveLength(1);
    expect(limited(0)).toHaveLength(2);
  });
});

describe("activityCards", () => {
  test("in the order of the config, once each", () => {
    const cards = ["skyline", "year", "skyline"];
    const { placed } = activityCards(
      config({ ...options, sections: { activity: { cards } } }),
      data,
      NOW,
    );
    expect(placed.map((card) => card.file)).toEqual(["assets/skyline", "assets/year"]);
  });

  test("the cards of the days are not drawn without private contributions", () => {
    const cards = ["year", "heatmap", "records"];
    const { placed, warnings } = activityCards(
      config({ sections: { activity: { cards } } }),
      data,
      NOW,
    );
    expect(placed.map((card) => card.name)).toEqual(["year"]);
    expect(warnings).toHaveLength(2);
    const later = activityCards(
      config({ sections: { activity: { cards: ["versus", "streak"] } } }),
      data,
      NOW,
    );
    expect(later.placed).toEqual([]);
    expect(later.warnings).toHaveLength(2);
    expect(warnings[0]).toContain('"heatmap"');
  });

  test("a card with nothing to show is left out", () => {
    const empty = { ...data, snapshots: [] };
    const { placed } = activityCards(everyCard, empty, NOW);
    expect(placed.map((card) => card.name)).toEqual(["year", "history"]);
  });
});

describe("a card in a page", () => {
  const [card] = upstreamCards(everyCard, data);
  const placed = { ...(card as NonNullable<typeof card>), label: 'Say "hi"' };
  const html = picture(placed, 1100);

  test("is two pictures, of which the window shows one, inside the link of the card", () => {
    expect(html).toBe(
      '<a href="https://github.com/big/lib/pulls?q=is%3Apr%20is%3Amerged%20author%3Aocto">' +
        '<picture><source media="not all and (min-width: 1100px)" srcset="assets/gap.svg" width="0"><source media="(prefers-color-scheme: dark)" srcset="assets/upstream/big--lib-dark.svg" width="49.55%"><img src="assets/upstream/big--lib-light.svg" width="49.55%" alt=""></picture>' +
        '<picture><source media="(min-width: 1100px)" srcset="assets/gap.svg" width="0"><source media="(prefers-color-scheme: dark)" srcset="assets/upstream/big--lib-dark.svg" width="100%"><img src="assets/upstream/big--lib-light.svg" width="100%" alt="Say &quot;hi&quot;"></picture>' +
        "</a>",
    );
  });

  test("says what it shows once, whichever picture is seen", () => {
    expect(html.match(/alt="[^"]+"/g)).toEqual(['alt="Say &quot;hi&quot;"']);
  });

  // GitHub rewrites the media of a source that names a colour scheme, for a
  // reader who has fixed a theme: a width in the same media would be lost.
  test("no source says both the theme and the width of the window", () => {
    const media = [...html.matchAll(/media="([^"]*)"/g)].map((m) => m[1] as string);
    expect(media).toHaveLength(4);
    expect(media.filter((m) => m.includes("prefers-color-scheme") && m.includes("width"))).toEqual(
      [],
    );
  });

  test("rows of two, with no space between the cards but the image that is one", () => {
    const three = gallery([placed, placed, placed], 768);
    expect(three).toHaveLength(5);
    expect(three[0]).toBe("<p>");
    expect(three[4]).toBe("</p>");
    const space =
      '<picture><source media="(min-width: 768px)" srcset="assets/gap.svg" width="0.8%"><img src="assets/gap.svg" width="0" alt=""></picture>';
    expect(three[1]).toBe(`${picture(placed, 768)}${space}<!--`);
    expect(three[2]).toBe(`-->${picture(placed, 768)}<!--`);
    // The odd one has no space after it: it stays at the left.
    expect(three[3]).toBe(`-->${picture(placed, 768)}`);
    expect(gallery([], 768)).toEqual([]);
  });
});

describe("reviewCards", () => {
  const reviewing = config({
    ...options,
    reviews: {
      cards: ["year", "skyline", "records", "repos"],
      style: "images",
    },
  });
  const of = (year: number, over = reviewing) =>
    reviewCards(
      over,
      data,
      snapshots.find((s) => s.year === year) as (typeof snapshots)[number],
      NOW,
    );

  test("the cards of the config, for the year, named from where the review is", () => {
    const { activity, warnings } = of(2026);
    expect(activity.map((card) => card.file)).toEqual([
      "assets/2026/year",
      "assets/2026/skyline",
      "assets/2026/records",
      "assets/2026/repos",
    ]);
    expect(warnings).toEqual([]);
    expect(activity[0]?.label).toStartWith("14,653 contributions in 2026");
  });

  test("a year that is over is seen from its end, not from today", () => {
    const { activity } = of(2025);
    // Nothing public was committed in it, so there is no card of the repositories.
    expect(activity.map((card) => card.name)).toEqual(["year", "skyline", "records"]);
    expect(activity[0]?.label).toStartWith("1,418 contributions in 2025");
    expect(activity[2]?.label).toContain("of 365 days");
    expect(of(2026).activity[2]?.label).toContain("of 341 days");
  });

  test("a card that spans years stops at the year of the review, and says its numbers", () => {
    const spanning = config({
      ...options,
      reviews: { cards: ["history", "heatmap"] },
    });
    const { activity } = of(2025, spanning);
    expect(activity.map((card) => card.file)).toEqual([
      "assets/2025/history",
      "assets/2025/heatmap",
    ]);
    // There is no table in a review for the chart to point to.
    expect(activity[0]?.label).toBe(
      "Contributions by year, 2023 to 2025: 1,571 in 2023, 0 of them public; 1,873 in 2024, 5 of them public; 1,418 in 2025, 3 of them public.",
    );
    expect(activity[1]?.label).toStartWith("Contributions week by week, 2023 to 2025");
  });

  test("the dial has as many rings as can be told apart, and counts the other repositories", () => {
    const many = Array.from({ length: DIAL_RINGS + 3 }, (_, i) =>
      activity(`octo/repo-${i + 1}`, { commits: 100 - i }),
    );
    const year = snapshot(2026, { activity: many, public: 1000 }, options);
    const dialing = config({ ...options, reviews: { cards: ["dial"] } });
    const [dial] = reviewCards(dialing, { ...data, snapshots: [year] }, year, NOW).activity;
    const svg = markup(render(dial as Drawn));
    expect(svg.match(/data-slot="dial-ring"/g)).toHaveLength(DIAL_RINGS);
    expect(svg).toContain(">3 more<");
    // 91, 92 and 93 commits are left for the three without a ring.
    expect(dial?.label).toEndWith("; and 3 more repositories with 276 commits.");
  });

  test("a card per repository made in the year, named after it, with what the snapshot knows of it", () => {
    const { created } = of(2026);
    expect(created.map((card) => [card.file, card.href])).toEqual([
      ["assets/2026/octo--app", "https://github.com/octo/app"],
      ["assets/2026/octo--site", "https://github.com/octo/site"],
    ]);
    const svg = markup(
      renderCard(created[0]?.node, {
        className: "repo",
        ...SIZES.repo,
        theme: light,
        label: "",
      }),
    );
    expect(svg).toContain("<b>app</b></div>");
    // The colour of the language comes from the repositories of today.
    expect(svg).toContain(
      '<i style="background:#dea584"></i><span>Rust</span><span>·</span><span>Created Mar 1</span>',
    );
    expect(svg).toContain("<em>3,000 commits in 2026</em>");
    expect(svg).not.toContain("Pushed");
    expect(svg).not.toContain("★");
    expect(created[0]?.label).toBe(
      "app: Drives `adb` & more <fast>. Rust. Created Mar 1. 3,000 commits in 2026.",
    );
  });

  test("an archived repository says so", () => {
    const year = snapshot(2019, { repos, days, private: 5 }, options);
    const { created } = reviewCards(reviewing, { ...data, snapshots: [year] }, year, NOW);
    expect(created).toHaveLength(1);
    expect(created[0]?.label).toBe("old: About old. C++. Created Mar 1. Archived.");
  });

  test("as a list, the repositories get no card", () => {
    const listed = config({ ...options, reviews: { cards: ["year"] } });
    expect(of(2026, listed).created).toEqual([]);
    expect(of(2026, config(options))).toEqual({
      activity: [],
      created: [],
      warnings: [],
    });
  });

  test("a year with a handful of contributions gets its numbers and no chart of its days", () => {
    const few = days.map((_, i) => (i < QUIET_YEAR - 1 ? 1 : 0));
    const year = snapshot(2012, { public: 6, days: few }, options);
    const { activity } = reviewCards(reviewing, { ...data, snapshots: [year] }, year, NOW);
    expect(activity.map((card) => card.name)).toEqual(["year"]);
    const busier = snapshot(2012, { public: 7, days: few.with(100, 1) }, options);
    expect(
      reviewCards(reviewing, { ...data, snapshots: [busier] }, busier, NOW).activity.map(
        (card) => card.name,
      ),
    ).toEqual(["year", "skyline", "records"]);
  });

  test("without private contributions the cards of the days are named, not drawn", () => {
    const open = config({ reviews: { cards: ["year", "records"] } });
    const year = snapshot(2026, { public: 5 });
    const { activity, warnings } = reviewCards(open, { ...data, snapshots: [year] }, year, NOW);
    expect(activity.map((card) => card.name)).toEqual(["year"]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toStartWith('the "records" card is drawn from the count of each day');
  });
});

describe("shareCards", () => {
  const sharing = (table: boolean) =>
    config({
      ...options,
      sections: { activity: { cards: ["year", "history"], table } },
      reviews: { cards: ["year", "history", "records"] },
    });
  const running = snapshots.find((s) => s.year === 2026) as (typeof snapshots)[number];
  const share = (over: ReturnType<typeof sharing>, of = running) =>
    shareCards(reviewCards(over, data, of, NOW).activity, of, buildAssets(over, data, NOW), "..");

  test("the running year's review shows the cards the README draws the same", () => {
    const { cards, own } = share(sharing(false));
    expect(cards.map((card) => card.file)).toEqual([
      "../assets/year",
      "../assets/history",
      "assets/2026/records",
    ]);
    expect(own.map((card) => card.file)).toEqual(["assets/2026/records"]);
  });

  // The README's history says its numbers are in the table under it; the review's says them.
  test("a card the README draws otherwise stays the review's", () => {
    const { own } = share(sharing(true));
    expect(own.map((card) => card.file)).toEqual(["assets/2026/history", "assets/2026/records"]);
  });

  test("a year that is over keeps every card of its own", () => {
    const { cards, own } = share(sharing(false), { ...running, final: true });
    expect(own).toEqual(cards);
    expect(own).toHaveLength(3);
  });
});

describe("language dots", () => {
  test("a file name per language", () => {
    expect(slug("Objective-C")).toBe("objective-c");
    expect(slug("C++")).toBe("cpp");
    expect(slug("C#")).toBe("csharp");
    expect(slug("Jupyter Notebook")).toBe("jupyter-notebook");
  });

  test("no dot without a language or a colour", () => {
    expect(languageDotPath({ language: "Rust", languageColor: "#dea584" })).toBe(
      "assets/lang/rust.svg",
    );
    expect(languageDotPath({ language: "Rust", languageColor: null })).toBeNull();
    expect(languageDotPath({ language: null, languageColor: null })).toBeNull();
  });
});

describe("buildAssets", () => {
  const dots = ["assets/lang/cpp.svg", "assets/lang/rust.svg", "assets/lang/typescript.svg"];

  test("the cards of the config in both themes, and a dot for every language in use", () => {
    const assets = buildAssets(config(options), data, NOW);
    expect([...assets.keys()].sort()).toEqual([
      "assets/gap.svg",
      "assets/history-dark.svg",
      "assets/history-light.svg",
      ...dots,
      "assets/year-dark.svg",
      "assets/year-light.svg",
    ]);
    expect(assets.get("assets/lang/rust.svg")).toContain('fill="#dea584"');
  });

  test("the cards of the repositories and of the projects, when they are images", () => {
    const images = config({
      ...options,
      sections: {
        activity: { enabled: false },
        recent: { style: "images", limit: 1 },
        contributions: { style: "images" },
      },
    });
    expect([...buildAssets(images, data, NOW).keys()].sort()).toEqual([
      "assets/gap.svg",
      ...dots,
      "assets/recent/octo--app-dark.svg",
      "assets/recent/octo--app-light.svg",
      "assets/upstream/big--lib-dark.svg",
      "assets/upstream/big--lib-light.svg",
      "assets/upstream/small--tool-dark.svg",
      "assets/upstream/small--tool-light.svg",
    ]);
  });

  test("the cards of the issues, when they are images", () => {
    const images = config({
      sections: { activity: { enabled: false }, issues: { style: "images" } },
    });
    const filed = [issue("big/lib", 1, "2026-11-01T00:00:00Z")];
    expect([...buildAssets(images, { ...data, filed }, NOW).keys()].sort()).toEqual([
      "assets/gap.svg",
      "assets/issues/big--lib-dark.svg",
      "assets/issues/big--lib-light.svg",
      ...dots,
    ]);
  });

  test("an empty dot, when a repository has no language", () => {
    const plain = {
      ...data,
      repos: [...repos, repo("spec", { language: null })],
    };
    const off = config({ sections: { activity: { enabled: false } } });
    const assets = buildAssets(off, plain, NOW);
    expect([...assets.keys()].sort()).toEqual([...dots, "assets/no-language.svg"]);
    expect(assets.get("assets/no-language.svg")).not.toContain("circle");
  });

  test("no cards when the section is off", () => {
    const off = config({ sections: { activity: { enabled: false } } });
    expect([...buildAssets(off, data, NOW).keys()].sort()).toEqual(dots);
  });
});
