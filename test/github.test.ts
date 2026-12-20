import { describe, expect, test } from "bun:test";

import {
  type ContributionsByRepository,
  type ContributionsCollection,
  toActivity,
  toCommitTimes,
  toIssues,
  toPullRequests,
  toRepos,
  toTotals,
} from "../src/github.ts";
import { issue, pr } from "./fixtures.ts";

function contribution(
  nameWithOwner: string,
  totalCount: number,
  over: { isPrivate?: boolean; isFork?: boolean } = {},
): ContributionsByRepository {
  return {
    repository: {
      nameWithOwner,
      url: `https://github.com/${nameWithOwner}`,
      isPrivate: false,
      isFork: false,
      owner: { login: nameWithOwner.split("/")[0] ?? "" },
      ...over,
    },
    contributions: { totalCount },
  };
}

function collection(
  over: Partial<ContributionsCollection>,
): ContributionsCollection {
  return {
    commitContributionsByRepository: [],
    pullRequestContributionsByRepository: [],
    issueContributionsByRepository: [],
    pullRequestReviewContributionsByRepository: [],
    ...over,
  };
}

describe("toActivity", () => {
  test("adds up the kinds of contribution per repository", () => {
    const rows = toActivity(
      collection({
        commitContributionsByRepository: [contribution("octo/app", 40)],
        pullRequestContributionsByRepository: [
          contribution("octo/app", 3),
          contribution("big/lib", 2),
        ],
        issueContributionsByRepository: [contribution("big/lib", 1)],
      }),
      ["octo"],
    );
    expect(rows).toEqual([
      {
        repo: { nameWithOwner: "octo/app", url: "https://github.com/octo/app" },
        commits: 40,
        prs: 3,
        issues: 0,
        reviews: 0,
      },
      {
        repo: { nameWithOwner: "big/lib", url: "https://github.com/big/lib" },
        commits: 0,
        prs: 2,
        issues: 1,
        reviews: 0,
      },
    ]);
  });

  test("never lets a private repository through", () => {
    const rows = toActivity(
      collection({
        commitContributionsByRepository: [
          contribution("octo/secret", 500, { isPrivate: true }),
          contribution("octo/app", 1),
        ],
        pullRequestReviewContributionsByRepository: [
          contribution("employer/internal", 9, { isPrivate: true }),
        ],
      }),
      ["octo"],
    );
    expect(rows.map((row) => row.repo.nameWithOwner)).toEqual(["octo/app"]);
  });

  test("leaves out the accounts' own forks, but not the forks of others", () => {
    const rows = toActivity(
      collection({
        pullRequestContributionsByRepository: [
          contribution("octo/jest", 1, { isFork: true }),
          contribution("Acme/react", 1, { isFork: true }),
          contribution("someone/fork", 1, { isFork: true }),
        ],
      }),
      ["octo", "acme"],
    );
    expect(rows.map((row) => row.repo.nameWithOwner)).toEqual(["someone/fork"]);
  });
});

describe("toPullRequests", () => {
  test("drops private repositories and empty search nodes, newest first", () => {
    const secret = pr("employer/internal", 1, "2026-06-01T00:00:00Z");
    secret.repository.isPrivate = true;
    const found = toPullRequests([
      pr("big/lib", 1, "2026-01-01T00:00:00Z"),
      {},
      secret,
      pr("big/lib", 2, "2026-03-01T00:00:00Z"),
    ]);
    expect(found.map((p) => p.url)).toEqual([
      "https://github.com/big/lib/pull/2",
      "https://github.com/big/lib/pull/1",
    ]);
  });
});

describe("toIssues", () => {
  const node = (
    repoName: string,
    number: number,
    createdAt: string,
    stateReason: string | null,
  ) => {
    const { completed: _, ...rest } = issue(repoName, number, createdAt);
    return { ...rest, stateReason };
  };

  test("drops private repositories and empty search nodes, newest first", () => {
    const secret = node("employer/internal", 1, "2026-06-01T00:00:00Z", null);
    secret.repository.isPrivate = true;
    const found = toIssues([
      node("big/lib", 1, "2026-01-01T00:00:00Z", null),
      {},
      secret,
      node("big/lib", 2, "2026-03-01T00:00:00Z", null),
    ]);
    expect(found.map((i) => i.url)).toEqual([
      "https://github.com/big/lib/issues/2",
      "https://github.com/big/lib/issues/1",
    ]);
  });

  test("completed only when closed as completed", () => {
    const reasons = ["COMPLETED", "NOT_PLANNED", "DUPLICATE", "REOPENED", null];
    const found = toIssues(
      reasons.map((r, i) =>
        node("big/lib", i, `2026-0${i + 1}-01T00:00:00Z`, r),
      ),
    );
    expect(found.toReversed().map((i) => i.completed)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("toRepos", () => {
  const node = (
    name: string,
    over: { isPrivate?: boolean; isFork?: boolean } = {},
  ) => ({
    name,
    nameWithOwner: `octo/${name}`,
    url: `https://github.com/octo/${name}`,
    description: null,
    isArchived: false,
    isPrivate: false,
    isFork: false,
    stargazerCount: 2,
    pushedAt: "2026-12-01T00:00:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    owner: { login: "octo" },
    primaryLanguage: { name: "Rust", color: "#dea584" },
    repositoryTopics: { nodes: [{ topic: { name: "cli" } }] },
    releases: { nodes: [] },
    ...over,
  });

  test("flattens the GraphQL shape", () => {
    const [repo] = toRepos([node("app")]);
    expect(repo).toMatchObject({
      owner: "octo",
      language: "Rust",
      languageColor: "#dea584",
      topics: ["cli"],
      releases: [],
    });
    expect(repo).not.toHaveProperty("isPrivate");
  });

  test("drops private repositories and forks", () => {
    const repos = toRepos([
      node("app"),
      node("secret", { isPrivate: true }),
      node("fork", { isFork: true }),
    ]);
    expect(repos.map((r) => r.name)).toEqual(["app"]);
  });
});

describe("toTotals", () => {
  const nodes = {
    y2026: {
      restrictedContributionsCount: 10584,
      contributionCalendar: {
        totalContributions: 14653,
        // GitHub cuts the year in weeks, and the first one may be short.
        weeks: [
          { contributionDays: [{ date: "2026-01-01", contributionCount: 3 }] },
          {
            contributionDays: [
              { date: "2026-01-04", contributionCount: 0 },
              { date: "2026-01-05", contributionCount: 12 },
            ],
          },
        ],
      },
    },
    y2023: {
      restrictedContributionsCount: 1571,
      contributionCalendar: { totalContributions: 1571, weeks: [] },
    },
  };

  test("splits each year into public and private, oldest first", () => {
    expect(toTotals(nodes, true)).toEqual([
      { year: 2023, public: 0, private: 1571, days: [] },
      { year: 2026, public: 4069, private: 10584, days: [3, 0, 12] },
    ]);
  });

  test("leaves the private count and the days out unless they are asked for", () => {
    expect(toTotals(nodes, false)).toEqual([
      { year: 2023, public: 0, private: 0, days: [] },
      { year: 2026, public: 4069, private: 0, days: [] },
    ]);
  });
});

describe("toCommitTimes", () => {
  test("in UTC and oldest first, without the offset each commit was written with", () => {
    const nodes = [
      { authoredDate: "2026-03-05T23:30:00+01:00" },
      { authoredDate: "2026-03-05T09:00:00-08:00" },
      { authoredDate: "2026-03-05T10:00:00Z" },
    ];
    expect(toCommitTimes(nodes)).toEqual([
      "2026-03-05T10:00:00.000Z",
      "2026-03-05T17:00:00.000Z",
      "2026-03-05T22:30:00.000Z",
    ]);
  });

  test("a date that cannot be read is left out", () => {
    expect(toCommitTimes([{ authoredDate: "soon" }])).toEqual([]);
  });
});
