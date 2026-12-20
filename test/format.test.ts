import { describe, expect, test } from "bun:test";

import {
  count,
  counted,
  date,
  esc,
  globToRegex,
  plural,
  sub,
  truncate,
} from "../src/format.ts";
import { NOW } from "./fixtures.ts";

describe("globToRegex", () => {
  test("a star matches any run of characters", () => {
    expect(globToRegex("action-*").test("action-retry")).toBe(true);
    expect(globToRegex("*-repro").test("jest-idle-repro")).toBe(true);
    expect(globToRegex("action-*").test("my-action-retry")).toBe(false);
  });

  test("other characters are literal, and case is ignored", () => {
    expect(globToRegex("a.b").test("axb")).toBe(false);
    expect(globToRegex("Mobile-Agent").test("mobile-agent")).toBe(true);
  });
});

describe("esc", () => {
  test("escapes what would break a link or a table", () => {
    expect(esc("[#12] a | b <img> *x*")).toBe(
      "\\[#12\\] a \\| b &lt;img> \\*x\\*",
    );
  });

  test("leaves code spans alone", () => {
    expect(esc("fix `a[0] | <b>` now")).toBe("fix `a[0] | <b>` now");
  });

  test("collapses whitespace and accepts nothing", () => {
    expect(esc("  a\n  b ")).toBe("a b");
    expect(esc(null)).toBe("");
  });
});

describe("truncate", () => {
  test("keeps short text", () => {
    expect(truncate("short", 20)).toBe("short");
    expect(truncate("no limit at all", 0)).toBe("no limit at all");
  });

  test("cuts at a word and drops trailing punctuation", () => {
    expect(truncate("Drives devices, emulators and phones", 16)).toBe(
      "Drives devices…",
    );
  });
});

test("count rounds large numbers", () => {
  expect(count(950)).toBe("950");
  expect(count(1234)).toBe("1.2k");
  expect(count(28204)).toBe("28k");
});

test("counted says in words what count writes", () => {
  expect(counted(1, "star")).toBe("1 star");
  expect(counted(950, "star")).toBe("950 stars");
  expect(counted(1234, "star")).toBe("1.2 thousand stars");
  expect(counted(28204, "star")).toBe("28 thousand stars");
});

test("plural", () => {
  expect(plural(1, "commit")).toBe("1 commit");
  expect(plural(3897, "commit")).toBe("3,897 commits");
  expect(plural(2, "repository", "repositories")).toBe("2 repositories");
});

test("date adds the year only when it is not the current one", () => {
  expect(date("2026-12-06T18:03:54Z", NOW)).toBe("Dec 6");
  expect(date("2025-03-01T00:00:00Z", NOW)).toBe("Mar 1, 2025");
});

test("sub is empty without parts", () => {
  expect(sub([])).toBe("");
  expect(sub(["Rust", "★ 8"])).toBe(" <sub>Rust · ★ 8</sub>");
});
