// Everything read from GitHub, through the gh CLI. Only public data leaves this
// file, whatever the token can see: a personal token sees private repositories
// that the token of a workflow run does not.

export interface Release {
  tagName: string;
  url: string;
  publishedAt: string | null;
  isPrerelease: boolean;
  isDraft: boolean;
}

export interface Repo {
  name: string;
  nameWithOwner: string;
  url: string;
  description: string | null;
  isArchived: boolean;
  stargazerCount: number;
  pushedAt: string;
  createdAt: string;
  owner: string;
  language: string | null;
  /** The colour GitHub gives the language, as a hex value. */
  languageColor: string | null;
  topics: string[];
  releases: Release[];
}

export interface RepoRef {
  nameWithOwner: string;
  url: string;
  isPrivate: boolean;
  stargazerCount: number;
  owner: { avatarUrl: string };
}

export interface PullRequest {
  title: string;
  url: string;
  mergedAt: string;
  repository: RepoRef;
}

export interface Issue {
  title: string;
  url: string;
  createdAt: string;
  /** Closed as completed, as opposed to open, or closed as not planned or a duplicate. */
  completed: boolean;
  repository: RepoRef;
}

export interface Activity {
  repo: { nameWithOwner: string; url: string };
  commits: number;
  prs: number;
  issues: number;
  reviews: number;
}

/** The contributions of one year. Private ones are only ever a count. */
export interface YearTotals {
  year: number;
  public: number;
  private: number;
}

export interface YearContributions extends YearTotals {
  /**
   * The count of every day of the year, from January 1. GitHub does not split
   * it, so it is empty unless private contributions are shown.
   */
  days: number[];
}

interface Page<T> {
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: T[];
}

interface RepoNode extends Omit<
  Repo,
  "owner" | "language" | "languageColor" | "topics" | "releases"
> {
  isPrivate: boolean;
  isFork: boolean;
  owner: { login: string };
  primaryLanguage: { name: string; color: string | null } | null;
  repositoryTopics: { nodes: { topic: { name: string } }[] };
  releases: { nodes: Release[] };
}

export interface ContributionsByRepository {
  repository: {
    nameWithOwner: string;
    url: string;
    isPrivate: boolean;
    isFork: boolean;
    owner: { login: string };
  };
  contributions: { totalCount: number };
}

const KINDS = {
  commits: "commitContributionsByRepository",
  prs: "pullRequestContributionsByRepository",
  issues: "issueContributionsByRepository",
  reviews: "pullRequestReviewContributionsByRepository",
} as const;

export type ContributionsCollection = Record<
  (typeof KINDS)[keyof typeof KINDS],
  ContributionsByRepository[]
>;

const ATTEMPTS = 3;

function gql<T>(query: string, variables: Record<string, unknown> = {}): T {
  for (let attempt = 1; ; attempt++) {
    const proc = Bun.spawnSync(["gh", "api", "graphql", "--input", "-"], {
      stdin: Buffer.from(JSON.stringify({ query, variables })),
      stderr: "pipe",
    });
    if (proc.exitCode === 0) {
      const body = JSON.parse(proc.stdout.toString()) as {
        data: T;
        errors?: { message: string }[];
      };
      if (body.errors?.length)
        throw new Error(body.errors.map((e) => e.message).join("; "));
      return body.data;
    }
    const error = proc.stderr.toString().trim();
    // GitHub answers 502 or 504 when a query runs out of time: worth another try.
    if (attempt === ATTEMPTS || !/HTTP 50[234]/.test(error)) {
      throw new Error(
        `gh api graphql failed: ${error || `exit ${proc.exitCode}`}`,
      );
    }
    Bun.sleepSync(1000 * 2 ** attempt);
  }
}

export function viewerLogin(): string {
  return gql<{ viewer: { login: string } }>("{ viewer { login } }").viewer
    .login;
}

export function fetchCreatedAt(user: string): string {
  return gql<{ user: { createdAt: string } }>(
    "query($user: String!) { user(login: $user) { createdAt } }",
    { user },
  ).user.createdAt;
}

/** The public repositories an account owns, forks left out. */
export function fetchRepos(owner: string): Repo[] {
  const repos: RepoNode[] = [];
  let after: string | null = null;
  do {
    const data: { repositoryOwner: { repositories: Page<RepoNode> } | null } =
      gql(
        `query($owner: String!, $after: String) {
        repositoryOwner(login: $owner) {
          repositories(first: 50, after: $after, privacy: PUBLIC, isFork: false,
                       ownerAffiliations: OWNER, orderBy: { field: PUSHED_AT, direction: DESC }) {
            pageInfo { hasNextPage endCursor }
            nodes {
              name nameWithOwner url description isArchived isPrivate isFork
              stargazerCount pushedAt createdAt owner { login }
              primaryLanguage { name color }
              repositoryTopics(first: 20) { nodes { topic { name } } }
              releases(first: 30, orderBy: { field: CREATED_AT, direction: DESC }) {
                nodes { tagName url publishedAt isPrerelease isDraft }
              }
            }
          }
        }
      }`,
        { owner, after },
      );
    if (!data.repositoryOwner)
      throw new Error(`No such user or organization: ${owner}`);
    const page = data.repositoryOwner.repositories;
    repos.push(...page.nodes);
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return toRepos(repos);
}

export function toRepos(nodes: RepoNode[]): Repo[] {
  return nodes
    .filter((node) => !node.isPrivate && !node.isFork)
    .map((node) => ({
      name: node.name,
      nameWithOwner: node.nameWithOwner,
      url: node.url,
      description: node.description,
      isArchived: node.isArchived,
      stargazerCount: node.stargazerCount,
      pushedAt: node.pushedAt,
      createdAt: node.createdAt,
      owner: node.owner.login,
      language: node.primaryLanguage?.name ?? null,
      languageColor: node.primaryLanguage?.color ?? null,
      topics: node.repositoryTopics.nodes.map((n) => n.topic.name),
      releases: node.releases.nodes,
    }));
}

/** Merged pull requests to public repositories outside the given accounts, newest first. */
export function searchMergedPRs(
  owners: string[],
  range: string,
): PullRequest[] {
  const [user, ...orgs] = owners;
  const mine = [`-user:${user}`, ...orgs.map((org) => `-org:${org}`)].join(" ");
  const q = `author:${user} is:pr is:merged is:public ${mine} merged:${range}`;
  const found: Partial<PullRequest>[] = [];
  let after: string | null = null;
  do {
    const data: { search: Page<Partial<PullRequest>> } = gql(
      `query($q: String!, $after: String) {
        search(query: $q, type: ISSUE, first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes { ... on PullRequest {
            title url mergedAt
            repository { nameWithOwner url isPrivate stargazerCount owner { avatarUrl(size: 80) } }
          } }
        }
      }`,
      { q, after },
    );
    found.push(...data.search.nodes);
    after = data.search.pageInfo.hasNextPage
      ? data.search.pageInfo.endCursor
      : null;
  } while (after);
  return toPullRequests(found);
}

export function toPullRequests(nodes: Partial<PullRequest>[]): PullRequest[] {
  return nodes
    .filter((pr): pr is PullRequest =>
      Boolean(pr.url && pr.mergedAt && pr.repository),
    )
    .filter((pr) => !pr.repository.isPrivate)
    .sort((a, b) => b.mergedAt.localeCompare(a.mergedAt));
}

/** Issues opened in public repositories outside the given accounts, newest first. */
export function searchFiledIssues(owners: string[], range: string): Issue[] {
  const [user, ...orgs] = owners;
  const mine = [`-user:${user}`, ...orgs.map((org) => `-org:${org}`)].join(" ");
  const q = `author:${user} is:issue is:public ${mine} created:${range}`;
  const found: IssueNode[] = [];
  let after: string | null = null;
  do {
    const data: { search: Page<IssueNode> } = gql(
      `query($q: String!, $after: String) {
        search(query: $q, type: ISSUE, first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes { ... on Issue {
            title url createdAt stateReason
            repository { nameWithOwner url isPrivate stargazerCount owner { avatarUrl(size: 80) } }
          } }
        }
      }`,
      { q, after },
    );
    found.push(...data.search.nodes);
    after = data.search.pageInfo.hasNextPage
      ? data.search.pageInfo.endCursor
      : null;
  } while (after);
  return toIssues(found);
}

export type IssueNode = Partial<Omit<Issue, "completed">> & {
  stateReason?: string | null;
};

export function toIssues(nodes: IssueNode[]): Issue[] {
  return nodes
    .filter((node): node is IssueNode & Omit<Issue, "completed"> =>
      Boolean(node.url && node.createdAt && node.repository),
    )
    .filter((node) => !node.repository.isPrivate)
    .map(({ title, url, createdAt, repository, stateReason }) => ({
      title,
      url,
      createdAt,
      completed: stateReason === "COMPLETED",
      repository,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** What the user did in one calendar year, per public repository. */
export function fetchActivity(owners: string[], year: number): Activity[] {
  const fields = Object.values(KINDS)
    .map(
      (field) => `${field}(maxRepositories: 100) {
        repository { nameWithOwner url isPrivate isFork owner { login } }
        contributions { totalCount }
      }`,
    )
    .join("\n");
  const data = gql<{
    user: { contributionsCollection: ContributionsCollection };
  }>(
    `query($user: String!, $from: DateTime!, $to: DateTime!) {
      user(login: $user) { contributionsCollection(from: $from, to: $to) { ${fields} } }
    }`,
    {
      user: owners[0],
      from: `${year}-01-01T00:00:00Z`,
      to: `${year}-12-31T23:59:59Z`,
    },
  );
  return toActivity(data.user.contributionsCollection, owners);
}

/** Drops private repositories, and the accounts' own forks of other projects. */
export function toActivity(
  collection: ContributionsCollection,
  owners: string[],
): Activity[] {
  const own = new Set(owners.map((o) => o.toLowerCase()));
  const rows = new Map<string, Activity>();
  for (const [kind, field] of Object.entries(KINDS) as [
    keyof typeof KINDS,
    string,
  ][]) {
    for (const { repository, contributions } of collection[
      field as keyof ContributionsCollection
    ]) {
      if (repository.isPrivate) continue;
      if (repository.isFork && own.has(repository.owner.login.toLowerCase()))
        continue;
      const { nameWithOwner, url } = repository;
      const row = rows.get(nameWithOwner) ?? {
        repo: { nameWithOwner, url },
        commits: 0,
        prs: 0,
        issues: 0,
        reviews: 0,
      };
      row[kind] += contributions.totalCount;
      rows.set(nameWithOwner, row);
    }
  }
  return [...rows.values()];
}

const YEARS_PER_REQUEST = 4;

export interface YearNode {
  restrictedContributionsCount: number;
  contributionCalendar: {
    totalContributions: number;
    weeks: {
      contributionDays: { date: string; contributionCount: number }[];
    }[];
  };
}

/**
 * How many contributions each year had. GitHub gives the private ones as one
 * number per year, and to others only when the user has chosen to show private
 * contributions on their profile.
 */
export function fetchTotals(
  user: string,
  years: number[],
  withPrivate: boolean,
): YearContributions[] {
  const nodes: Record<string, YearNode> = {};
  // A few years per request: all of them at once runs into GitHub's time limit.
  for (let i = 0; i < years.length; i += YEARS_PER_REQUEST) {
    const fields = years.slice(i, i + YEARS_PER_REQUEST).map(
      (year) => `y${year}: contributionsCollection(
        from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z"
      ) {
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }`,
    );
    const data = gql<{ user: Record<string, YearNode> }>(
      `query($user: String!) { user(login: $user) { ${fields.join("\n")} } }`,
      { user },
    );
    Object.assign(nodes, data.user);
  }
  return toTotals(nodes, withPrivate);
}

export function toTotals(
  nodes: Record<string, YearNode>,
  withPrivate: boolean,
): YearContributions[] {
  return Object.entries(nodes)
    .map(([key, node]) => {
      const hidden = node.restrictedContributionsCount;
      const calendar = node.contributionCalendar;
      const days = calendar.weeks
        .flatMap((week) => week.contributionDays)
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((day) => day.contributionCount);
      return {
        year: Number(key.slice(1)),
        public: Math.max(0, calendar.totalContributions - hidden),
        private: withPrivate ? hidden : 0,
        // The days count private work too: without it they are not kept.
        days: withPrivate ? days : [],
      };
    })
    .sort((a, b) => a.year - b.year);
}

/**
 * Images as data URIs, by their address. A card is an image itself and cannot
 * load another one, so the avatars it shows travel inside it. One that cannot
 * be fetched is left out, and its card goes without.
 */
export async function fetchImages(
  urls: string[],
): Promise<Record<string, string>> {
  const images: Record<string, string> = {};
  await Promise.all(
    [...new Set(urls)].map(async (url) => {
      try {
        const response = await fetch(url);
        if (!response.ok) return;
        const type = response.headers.get("content-type") ?? "image/png";
        const bytes = Buffer.from(await response.arrayBuffer());
        images[url] = `data:${type};base64,${bytes.toString("base64")}`;
      } catch {
        // No avatar is not worth failing the run for.
      }
    }),
  );
  return images;
}

/** The id of an account, which is how a commit history is asked for one author. */
export function fetchUserId(user: string): string {
  return gql<{ user: { id: string } }>(
    "query($user: String!) { user(login: $user) { id } }",
    {
      user,
    },
  ).user.id;
}

interface HistoryNode {
  authoredDate: string;
}

/**
 * When the commits of one author were made, per repository, on the default
 * branch, between two moments. Only the time of a commit is read, and private
 * repositories are left out even when asked for.
 */
export function fetchCommitTimes(
  repos: Pick<Repo, "nameWithOwner">[],
  author: string,
  since: string,
  until: string,
): Record<string, string[]> {
  const times: Record<string, string[]> = {};
  for (const { nameWithOwner } of repos) {
    const [owner, name] = nameWithOwner.split("/");
    const nodes: HistoryNode[] = [];
    let after: string | null = null;
    do {
      const data: {
        repository: {
          isPrivate: boolean;
          defaultBranchRef: {
            target: { history?: Page<HistoryNode> } | null;
          } | null;
        } | null;
      } = gql(
        `query($owner: String!, $name: String!, $author: ID!, $since: GitTimestamp!,
               $until: GitTimestamp!, $after: String) {
          repository(owner: $owner, name: $name) {
            isPrivate
            defaultBranchRef { target { ... on Commit {
              history(first: 100, after: $after, since: $since, until: $until,
                      author: { id: $author }) {
                pageInfo { hasNextPage endCursor }
                nodes { authoredDate }
              }
            } } }
          }
        }`,
        { owner, name, author, since, until, after },
      );
      const history = data.repository?.defaultBranchRef?.target?.history;
      if (!history || data.repository?.isPrivate) break;
      nodes.push(...history.nodes);
      after = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null;
    } while (after);
    if (nodes.length) times[nameWithOwner] = toCommitTimes(nodes);
  }
  return times;
}

/** The times in UTC, oldest first: the offset a commit was written with is dropped. */
export function toCommitTimes(nodes: HistoryNode[]): string[] {
  return nodes
    .map((node) => new Date(node.authoredDate))
    .filter((date) => !Number.isNaN(date.getTime()))
    .map((date) => date.toISOString())
    .sort();
}
