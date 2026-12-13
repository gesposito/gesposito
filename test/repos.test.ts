import { describe, expect, test } from "bun:test";

import { ownWork } from "../src/repos.ts";
import { activity, repo } from "./fixtures.ts";

describe("ownWork", () => {
  const repos = [
    repo("app"),
    repo("site", { owner: "Studio" }),
    repo("tool", { owner: "studio" }),
    repo("docs", { owner: "studio" }),
    repo("game", { owner: "company" }),
  ];
  const names = (kept: typeof repos) => kept.map((r) => r.nameWithOwner);

  test("all of the user's own, and of an organization only what they worked on", () => {
    const worked = [
      activity("studio/site", { commits: 3 }),
      activity("Studio/Tool", { commits: 0, prs: 1 }),
      activity("studio/docs", { commits: 0, prs: 0, reviews: 4, issues: 2 }),
    ];
    expect(names(ownWork(repos, "Octo", worked))).toEqual([
      "octo/app",
      "Studio/site",
      "studio/tool",
    ]);
  });

  test("an organization the user never worked in shows nothing of it", () => {
    expect(names(ownWork(repos, "octo", []))).toEqual(["octo/app"]);
  });
});
