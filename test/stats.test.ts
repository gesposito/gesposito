import { describe, expect, test } from "bun:test";

import { level } from "../src/cards/parts/share.ts";
import {
  chartYears,
  commitsIn,
  elapsedDays,
  historyLabel,
  languageMix,
  lastDays,
  niceTicks,
  records,
  repoSpans,
  repoYears,
  topRepos,
  versus,
  WEEK_STEPS,
  weekdayTotals,
  weekly,
  weeklyCommits,
  yearStats,
} from "../src/stats.ts";
import { activity, config, NOW, pr, repo, snapshot } from "./fixtures.ts";

const totals = [
  { year: 2023, public: 0, private: 1571 },
  { year: 2024, public: 5, private: 1868 },
  { year: 2025, public: 3, private: 1415 },
  { year: 2026, public: 4069, private: 10584 },
];

const repos = [
  repo("app", {
    createdAt: "2026-03-01T00:00:00Z",
    language: "Rust",
    languageColor: "#dea584",
  }),
  repo("site", {
    createdAt: "2026-11-30T08:00:00Z",
    pushedAt: "2026-12-06T00:00:00Z",
  }),
  repo("bug-repro", {
    createdAt: "2026-05-01T00:00:00Z",
    language: null,
    languageColor: null,
  }),
];

const snapshots = totals.map((t) =>
  snapshot(
    t.year,
    {
      public: t.public,
      private: t.private,
      repos,
      activity:
        t.year === 2026
          ? [
              activity("octo/app", { commits: 3000, prs: 100 }),
              activity("octo/site", { commits: 890 }),
              activity("octo/bug-repro", { commits: 4 }),
              activity("big/lib", { commits: 3, prs: 14, issues: 2 }),
            ]
          : [],
      merged:
        t.year === 2026
          ? [
              pr("big/lib", 1, "2026-11-01T00:00:00Z"),
              pr("big/lib", 2, "2026-11-02T00:00:00Z"),
            ]
          : [],
    },
    { exclude: { repos: ["*-repro"] } },
  ),
);

const data = { repos, snapshots };
const year = snapshots.at(-1) as (typeof snapshots)[number];

describe("historyLabel", () => {
  test("points to the table when there is one", () => {
    expect(historyLabel(totals, true)).toBe(
      "Contributions by year, 2023 to 2026. 14,653 in 2026, 4,069 of them public. The numbers of every year are in the table below.",
    );
  });

  test("says every year when there is none", () => {
    expect(historyLabel(totals, true, false)).toBe(
      "Contributions by year, 2023 to 2026: 1,571 in 2023, 0 of them public; 1,873 in 2024, 5 of them public; 1,418 in 2025, 3 of them public; 14,653 in 2026, 4,069 of them public.",
    );
    expect(historyLabel(totals.slice(2), false, false)).toBe(
      "Contributions by year, 2025 to 2026: 1,418 in 2025; 14,653 in 2026.",
    );
    expect(
      historyLabel([{ year: 2026, public: 0, private: 0 }], true, false),
    ).toBe("Contributions by year, 2026 to 2026: 0 in 2026.");
  });
});

describe("niceTicks", () => {
  test("round steps to a little over the largest value", () => {
    expect(niceTicks(14653)).toEqual([0, 5000, 10000, 15000]);
    expect(niceTicks(416)).toEqual([0, 200, 400, 600]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
  });

  test("an empty chart still has an axis", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

test("yearStats adds up the year", () => {
  expect(yearStats(data, 2026)).toEqual({
    year: 2026,
    public: 4069,
    private: 10584,
    total: 14653,
    commits: 3897,
    prs: 114,
    newRepos: 2,
    mergedUpstream: 2,
  });
});

test("a year without a snapshot counts as empty", () => {
  expect(yearStats(data, 2030)).toMatchObject({
    total: 0,
    commits: 0,
    newRepos: 0,
  });
});

test("chartYears keeps the last years, or all of them", () => {
  const last = (years: number) =>
    chartYears(config({ sections: { activity: { years } } }), snapshots);
  expect(last(2).map((t) => t.year)).toEqual([2025, 2026]);
  expect(last(0)).toHaveLength(4);
  expect(last(12)).toHaveLength(4);
});

describe("the days of a year", () => {
  test("weeks are counted from January 1, and the last one is short", () => {
    const days = Array.from({ length: 365 }, () => 1);
    const weeks = weekly(days);
    expect(weeks).toHaveLength(53);
    expect(weeks[0]).toBe(7);
    expect(weeks[52]).toBe(1);
  });

  test("a year under way has only begun the days up to today", () => {
    expect(elapsedDays(2026, 365, NOW)).toBe(341);
    expect(elapsedDays(2025, 365, NOW)).toBe(365);
    expect(elapsedDays(2027, 365, NOW)).toBe(0);
  });

  test("a shade for nothing, and five more as the count grows", () => {
    expect(
      [0, 1, 9, 10, 99, 100, 300, 5000].map((n) => level(n, WEEK_STEPS)),
    ).toEqual([0, 1, 1, 2, 3, 4, 5, 5]);
  });

  test("the days of the week, Monday first", () => {
    // January 1, 2026 is a Thursday.
    expect(weekdayTotals(2026, [5, 0, 0, 0, 2, 0, 0, 3])).toEqual([
      2, 0, 0, 8, 0, 0, 0,
    ]);
  });
});

describe("records", () => {
  const days = Array.from({ length: 365 }, () => 0);
  // Jan 3 to Jan 5, then Feb 1, then a day that has not come yet.
  Object.assign(days, { 2: 4, 3: 9, 4: 1, 31: 9, 350: 500 });
  const found = records(2026, days, NOW);

  test("the best day is the first of the days that tie, and never a day to come", () => {
    expect(found.best).toEqual({
      count: 9,
      date: new Date("2026-01-04T00:00:00Z"),
    });
  });

  test("the longest run of days in a row", () => {
    expect(found.streak).toEqual({
      length: 3,
      from: new Date("2026-01-03T00:00:00Z"),
      to: new Date("2026-01-05T00:00:00Z"),
    });
  });

  test("the busiest week, and the days that had something", () => {
    expect(found.week).toEqual({
      count: 14,
      from: new Date("2026-01-01T00:00:00Z"),
    });
    expect(found.active).toBe(4);
    expect(found.elapsed).toBe(341);
  });

  test("a year with nothing has no records", () => {
    expect(records(2026, [], NOW)).toEqual({
      active: 0,
      elapsed: 0,
      best: null,
      streak: null,
      week: null,
    });
  });
});

describe("topRepos", () => {
  const options = config({ exclude: { repos: ["*-repro"] } });

  test("most commits first, without the excluded ones", () => {
    expect(topRepos(options, year, 6)).toEqual([
      { label: "app", url: "https://github.com/octo/app", commits: 3000 },
      { label: "site", url: "https://github.com/octo/site", commits: 890 },
      { label: "big/lib", url: "https://github.com/big/lib", commits: 3 },
    ]);
  });

  test("no more than asked for", () => {
    expect(topRepos(options, year, 1)).toHaveLength(1);
  });
});

describe("languageMix", () => {
  test("by the language of the repository, the rest as Other", () => {
    // big/lib is not one of the user's repositories, bug-repro has no language.
    expect(languageMix(data, year, 4)).toEqual([
      { name: "Rust", color: "#dea584", commits: 3000 },
      { name: "TypeScript", color: "#3178c6", commits: 890 },
      { name: "Other", color: null, commits: 7 },
    ]);
  });

  test("a language past the limit, or under one in a hundred, goes under Other", () => {
    expect(languageMix(data, year, 1)).toEqual([
      { name: "Rust", color: "#dea584", commits: 3000 },
      { name: "Other", color: null, commits: 897 },
    ]);
    const small = snapshot(2026, {
      activity: [
        activity("octo/app", { commits: 995 }),
        activity("octo/site", { commits: 5 }),
      ],
    });
    expect(languageMix(data, small, 4).map((s) => s.name)).toEqual([
      "Rust",
      "Other",
    ]);
  });
});

describe("repoSpans", () => {
  test("from the day a repository was created to its latest push", () => {
    expect(repoSpans(data, year, NOW)).toEqual([
      { name: "app", from: 59, to: 334 },
      { name: "site", from: 333, to: 339 },
    ]);
  });

  test("a push after the year is over counts as its last day", () => {
    const later = new Date("2027-03-01T00:00:00Z");
    const pushed = [
      repo("app", {
        createdAt: "2026-03-01T00:00:00Z",
        pushedAt: "2027-02-01T00:00:00Z",
      }),
    ];
    expect(repoSpans({ repos: pushed, snapshots }, year, later)).toEqual([
      { name: "app", from: 59, to: 364 },
    ]);
  });

  test("a repository that is gone has no span", () => {
    expect(repoSpans({ repos: [], snapshots }, year, NOW)).toEqual([]);
  });
});

// The days are only kept in a snapshot when private contributions are counted.
const withDays = { privateContributions: true };

describe("lastDays", () => {
  const year = (n: number) => Array.from({ length: 365 }, () => n);

  test("the days up to today, oldest first", () => {
    const data = {
      repos: [],
      snapshots: [snapshot(2026, { days: year(2) }, withDays)],
    };
    const found = lastDays(data, NOW, 30);
    expect(found?.values).toHaveLength(30);
    expect(found?.from.toISOString()).toBe("2026-11-08T00:00:00.000Z");
  });

  test("a young year borrows from the one before", () => {
    const data = {
      repos: [],
      snapshots: [
        snapshot(2026, { days: year(1) }, withDays),
        snapshot(2027, { days: year(2) }, withDays),
      ],
    };
    const found = lastDays(data, new Date("2027-01-03T09:00:00Z"), 5);
    expect(found?.values).toEqual([1, 1, 2, 2, 2]);
    expect(found?.from.toISOString()).toBe("2026-12-30T00:00:00.000Z");
  });

  test("nothing without the days of this year", () => {
    expect(
      lastDays({ repos: [], snapshots: [snapshot(2026)] }, NOW, 30),
    ).toBeNull();
  });
});

describe("versus", () => {
  const before = snapshot(
    2025,
    {
      // One a day until October, then nothing.
      days: Array.from({ length: 365 }, (_, i) => (i < 273 ? 1 : 0)),
      repos: [
        repo("early", { createdAt: "2025-02-01T00:00:00Z" }),
        repo("late", { createdAt: "2025-12-20T00:00:00Z" }),
      ],
      merged: [
        pr("big/lib", 1, "2025-12-07T23:00:00Z"),
        pr("big/lib", 2, "2025-12-08T00:00:00Z"),
      ],
    },
    withDays,
  );
  const current = snapshot(
    2026,
    {
      days: Array.from({ length: 365 }, (_, i) => (i % 2 ? 0 : 3)),
      repos,
      merged: [pr("big/lib", 3, "2026-11-01T00:00:00Z")],
    },
    withDays,
  );

  test("this year so far against last year by the same day", () => {
    const found = versus({ repos, snapshots: [before, current] }, NOW);
    expect(found?.upTo.toISOString()).toBe("2025-12-07T00:00:00.000Z");
    expect(found?.stats).toEqual([
      { label: "Contributions", value: 513, previous: 273 },
      { label: "Active days", value: 171, previous: 273 },
      // What came after December 7 last year is not held against this one.
      { label: "New repos", value: 3, previous: 1 },
      { label: "Merged upstream", value: 1, previous: 1 },
    ]);
  });

  test("needs the days of both years", () => {
    expect(versus({ repos, snapshots: [current] }, NOW)).toBeNull();
    expect(
      versus({ repos, snapshots: [snapshot(2025), current] }, NOW),
    ).toBeNull();
  });
});

describe("commit times", () => {
  const times = {
    "octo/app": [
      "2025-12-31T23:30:00Z",
      "2026-01-01T00:10:00Z",
      "2026-01-08T12:00:00Z",
    ],
    "acme/Site": ["2026-01-08T23:30:00Z"],
  };

  test("of one year, for every repository or for one", () => {
    expect(commitsIn(times, 2026)).toHaveLength(3);
    expect(commitsIn(times, 2026, "acme/site")).toEqual([
      "2026-01-08T23:30:00Z",
    ]);
    expect(commitsIn(times, 2026, "octo/gone")).toEqual([]);
  });

  test("by week, counted from January 1 as the days are", () => {
    const weeks = weeklyCommits(commitsIn(times, 2026), 2026);
    expect(weeks).toHaveLength(53);
    expect(weeks.slice(0, 3)).toEqual([1, 2, 0]);
  });
});

describe("repoYears", () => {
  const year = snapshot(2026, {
    activity: [
      activity("octo/app", { commits: 30 }),
      activity("octo/Site", { commits: 9 }),
      activity("big/lib", { commits: 3 }),
      activity("octo/old", { commits: 1 }),
    ],
  });
  const own = [
    ...repos,
    repo("old", {
      createdAt: "2019-03-01T00:00:00Z",
      pushedAt: "2027-01-02T00:00:00Z",
    }),
  ];
  const found = repoYears(
    config(),
    { repos: own, snapshots: [year] },
    year,
    NOW,
    6,
  );

  test("the repositories with the most commits, each with its days in the year", () => {
    expect(found.map((r) => [r.label, r.commits])).toEqual([
      ["app", 30],
      ["Site", 9],
      ["big/lib", 3],
      ["old", 1],
    ]);
    // March 1 is day 59, and the default push of the fixtures is December 1.
    expect(found[0]?.span).toEqual({ from: 59, to: 334 });
    expect(found[1]?.span).toEqual({ from: 333, to: 339 });
  });

  test("an older repository starts with the year, and a later push ends today", () => {
    expect(found[3]?.span).toEqual({ from: 0, to: 340 });
  });

  test("a repository that is someone else's has no days to tell", () => {
    expect(found[2]?.span).toBeNull();
    expect(
      repoYears(config(), { repos: own, snapshots: [year] }, year, NOW, 2),
    ).toHaveLength(2);
  });
});
