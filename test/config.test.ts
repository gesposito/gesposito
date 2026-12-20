import { describe, expect, test } from "bun:test";

import {
  DEFAULTS,
  merge,
  needsCommitTimes,
  parseConfig,
} from "../src/config.ts";

describe("merge", () => {
  test("objects merge key by key, arrays are replaced", () => {
    const merged = merge(
      { a: { b: 1, c: 2 }, list: [1, 2] },
      { a: { c: 3 }, list: [9] },
    );
    expect(merged).toEqual({ a: { b: 1, c: 3 }, list: [9] });
  });
});

describe("parseConfig", () => {
  test("an empty file gives the defaults", () => {
    expect(parseConfig({})).toEqual(DEFAULTS);
  });

  test("options are laid over the defaults", () => {
    const config = parseConfig({ sections: { recent: { limit: 3 } } });
    expect(config.sections.recent.limit).toBe(3);
    expect(config.sections.recent.title).toBe("Recently active");
    expect(config.sections.releases.enabled).toBe(true);
  });

  test("refuses an unknown option, naming where it is", () => {
    expect(() => parseConfig({ sections: { recent: { limt: 3 } } })).toThrow(
      "sections.recent.limt: unknown option",
    );
  });

  test("refuses a value of the wrong type", () => {
    expect(() => parseConfig({ orgs: "acme" })).toThrow(
      "orgs: expected array, got string",
    );
    expect(() => parseConfig({ sections: { recent: false } })).toThrow(
      "sections.recent: expected an object",
    );
  });

  test("refuses a style or a field it does not know", () => {
    expect(() =>
      parseConfig({ sections: { projects: { style: "grid" } } }),
    ).toThrow("grid");
    expect(() =>
      parseConfig({ sections: { recent: { show: ["forks"] } } }),
    ).toThrow("forks");
  });

  test("the table of the years is there unless it is turned off", () => {
    expect(parseConfig({}).sections.activity.table).toBe(true);
    expect(
      parseConfig({ sections: { activity: { table: false } } }).sections
        .activity.table,
    ).toBe(false);
    expect(() =>
      parseConfig({ sections: { activity: { table: "no" } } }),
    ).toThrow("sections.activity.table: expected boolean, got string");
  });

  test("refuses a card it cannot draw", () => {
    const cards = ["year", "pie"];
    expect(() => parseConfig({ sections: { activity: { cards } } })).toThrow(
      'sections.activity.cards: "pie" is not one of year, history, heatmap',
    );
    expect(
      parseConfig({ sections: { activity: { cards: [] } } }).sections.activity
        .cards,
    ).toEqual([]);
  });

  test("the times of the commits are asked for only by what draws them", () => {
    expect(needsCommitTimes(parseConfig({}))).toBe(false);
    const weeks = { style: "images", show: ["weeks"] };
    expect(needsCommitTimes(parseConfig({ sections: { recent: weeks } }))).toBe(
      true,
    );
    // A list has no room for a sparkline.
    expect(
      needsCommitTimes(
        parseConfig({ sections: { recent: { show: ["weeks"] } } }),
      ),
    ).toBe(false);
  });

  test("a group needs a title", () => {
    expect(() =>
      parseConfig({ sections: { projects: { groups: [{ repos: ["a"] }] } } }),
    ).toThrow("groups[0]: needs a title");
  });

  test("a review takes the cards the README takes, and its repositories as a list or as cards", () => {
    expect(parseConfig({}).reviews).toMatchObject({ cards: [], style: "list" });
    expect(
      parseConfig({ reviews: { cards: ["year", "history"] } }).reviews.cards,
    ).toEqual(["year", "history"]);
    expect(() => parseConfig({ reviews: { cards: ["year", "pie"] } })).toThrow(
      'reviews.cards: "pie" is not one of year, history, heatmap',
    );
    expect(() => parseConfig({ reviews: { style: "cards" } })).toThrow(
      'reviews.style: "cards" is not one of list, images',
    );
  });

  test("reviews.since takes a year or null", () => {
    expect(parseConfig({ reviews: { since: 2020 } }).reviews.since).toBe(2020);
    expect(() => parseConfig({ reviews: { since: "2020" } })).toThrow(
      "reviews.since",
    );
  });
});
