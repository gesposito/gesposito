import { describe, expect, test } from "bun:test";

import {
  isEmpty,
  isSettled,
  parseSnapshot,
  serializeSnapshot,
  takeSnapshot,
  yearsToFetch,
  yearsWithoutDays,
  yearsWithoutIssues,
} from "../src/snapshot.ts";
import { activity, config, issue, pr, release, repo, snapshot } from "./fixtures.ts";

describe("takeSnapshot", () => {
  const repos = [
    repo("late", { createdAt: "2026-09-01T00:00:00Z" }),
    repo("early", {
      createdAt: "2026-02-01T00:00:00Z",
      isArchived: true,
      releases: [
        release("v2.0.0", "2026-10-01T00:00:00Z"),
        release("v2.0.0-rc.1", "2026-08-01T00:00:00Z", { isPrerelease: true }),
        release("v1.0.0", "2026-06-01T00:00:00Z"),
        release("v0.9.0", "2025-12-31T00:00:00Z"),
      ],
    }),
    repo("older", { createdAt: "2019-01-01T00:00:00Z" }),
    repo("bug-repro", { createdAt: "2026-03-01T00:00:00Z" }),
    repo("octo", { createdAt: "2026-03-01T00:00:00Z" }),
  ];
  const taken = takeSnapshot(config({ exclude: { repos: ["*-repro"] } }), {
    year: 2026,
    final: true,
    totals: { year: 2026, public: 40, private: 2 } as {
      public: number;
      private: number;
    },
    activity: [activity("octo/early", { commits: 38 })],
    merged: [pr("big/lib", 1, "2026-11-01T00:00:00Z")],
    filed: [issue("big/lib", 4, "2026-10-01T00:00:00Z")],
    repos,
  });

  test("keeps the issues filed elsewhere", () => {
    expect(taken.filed?.map((i) => i.url)).toEqual(["https://github.com/big/lib/issues/4"]);
  });

  test("keeps the repositories made in the year, oldest first, archived ones too", () => {
    expect(taken.created.map((r) => r.name)).toEqual(["early", "late"]);
    expect(taken.created[0]).toEqual({
      name: "early",
      nameWithOwner: "octo/early",
      url: "https://github.com/octo/early",
      owner: "octo",
      description: "About early",
      language: "TypeScript",
      isArchived: true,
      createdAt: "2026-02-01T00:00:00Z",
    });
  });

  test("keeps the releases of the year, oldest first, without prereleases", () => {
    expect(taken.released.map((r) => r.tagName)).toEqual(["v1.0.0", "v2.0.0"]);
    expect(taken.released[0]?.repo).toEqual({
      name: "early",
      nameWithOwner: "octo/early",
      url: "https://github.com/octo/early",
      owner: "octo",
    });
  });

  test("holds only the two counts as totals, whatever else comes with them", () => {
    expect(taken.totals).toEqual({ public: 40, private: 2 });
  });

  test("survives being written and read", () => {
    expect(parseSnapshot(serializeSnapshot(taken), "snapshots/2026.json")).toEqual(taken);
  });
});

describe("the days of the year", () => {
  const days = [0, 3, 12, 0, 1];
  const shown = { privateContributions: true };

  test("are kept only when private contributions are shown: they are counted in", () => {
    expect(snapshot(2026, { days }, shown).days).toEqual(days);
    expect(snapshot(2026, { days })).not.toHaveProperty("days");
    expect(snapshot(2026, { days: [] }, shown)).not.toHaveProperty("days");
  });

  test("are written on one line, and read back", () => {
    const text = serializeSnapshot(snapshot(2026, { days, public: 16 }, shown));
    expect(text).toContain('\n  "days": [0, 3, 12, 0, 1]\n');
    expect(parseSnapshot(text, "2026.json").days).toEqual(days);
  });

  test("the snapshots without them are the ones to ask about, if they are wanted at all", () => {
    const snapshots = [snapshot(2024), snapshot(2025, { days }, shown), snapshot(2026)];
    expect(yearsWithoutDays(config(shown), snapshots)).toEqual([2024, 2026]);
    expect(yearsWithoutDays(config(), snapshots)).toEqual([]);
  });
});

test("parseSnapshot refuses a file that is something else", () => {
  expect(() => parseSnapshot('{"year": 2026}', "snapshots/2026.json")).toThrow(
    "snapshots/2026.json is not a snapshot",
  );
});

describe("the issues filed", () => {
  test("the snapshots taken before them are the ones to ask about", () => {
    const old = { ...snapshot(2024) };
    delete old.filed;
    expect(yearsWithoutIssues([old, snapshot(2025)])).toEqual([2024]);
  });
});

describe("isEmpty", () => {
  test("a year with nothing in it", () => {
    expect(isEmpty(snapshot(2012))).toBe(true);
    expect(
      isEmpty(
        snapshot(2012, {
          filed: [issue("big/lib", 1, "2012-03-01T00:00:00Z")],
        }),
      ),
    ).toBe(false);
  });

  test("a private count alone is something", () => {
    expect(isEmpty(snapshot(2023, { private: 1571 }))).toBe(false);
    expect(
      isEmpty(
        snapshot(2011, {
          repos: [repo("first", { createdAt: "2011-11-01T00:00:00Z" })],
        }),
      ),
    ).toBe(false);
  });
});

describe("isSettled", () => {
  test("a year closes two weeks after it ends, for commits pushed late", () => {
    const at = (iso: string) => isSettled(2026, new Date(iso));
    expect(at("2026-12-31T23:59:59Z")).toBe(false);
    expect(at("2027-01-01T07:19:00Z")).toBe(false);
    expect(at("2027-01-14T23:59:59Z")).toBe(false);
    expect(at("2027-01-15T00:00:00Z")).toBe(true);
  });
});

describe("yearsToFetch", () => {
  const snapshots = new Map([
    [2023, { ...snapshot(2023), final: true }],
    [2024, { ...snapshot(2024), final: true }],
    [2025, snapshot(2025)],
  ]);
  const range = { first: 2022, thisYear: 2026, snapshots };

  test("the years without a snapshot, and the ones taken before they ended", () => {
    expect(yearsToFetch(range)).toEqual([2022, 2025, 2026]);
  });

  test("once every past year is final, only this year", () => {
    const settled = new Map(
      [2022, 2023, 2024, 2025].map((y) => [y, { ...snapshot(y), final: true }]),
    );
    expect(yearsToFetch({ ...range, snapshots: settled })).toEqual([2026]);
  });

  test("a final year again, on request", () => {
    expect(yearsToFetch({ ...range, refresh: [2023] })).toEqual([2022, 2023, 2025, 2026]);
    expect(yearsToFetch({ ...range, refresh: "all" })).toEqual([2022, 2023, 2024, 2025, 2026]);
  });
});
