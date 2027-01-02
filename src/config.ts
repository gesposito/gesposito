export type Show = "description" | "language" | "stars" | "pushed" | "weeks";

/** The cards of the activity section, in no order: the config gives it. */
export const ACTIVITY_CARDS = [
  "year",
  "history",
  "heatmap",
  "skyline",
  "rhythm",
  "records",
  "repos",
  "languages",
  "spans",
  "versus",
  "treemap",
  "streak",
  "dial",
] as const;

export type ActivityCard = (typeof ACTIVITY_CARDS)[number];

/** The cards drawn from the count of each day, which holds private work too. */
export const DAY_CARDS: readonly ActivityCard[] = [
  "heatmap",
  "skyline",
  "rhythm",
  "records",
  "versus",
  "streak",
];

export interface Group {
  title: string;
  /** Repository names, owner/name pairs, or globs such as "action-*". */
  repos?: string[];
  /** Every repository carrying one of these topics. */
  topics?: string[];
  /** Let archived repositories into this group. */
  archived?: boolean;
}

export interface Config {
  user: string;
  orgs: string[];
  exclude: { repos: string[]; archived: boolean };
  /** Count contributions to private repositories. Only ever a number, never a name. */
  privateContributions: boolean;
  descriptionLength: number;
  headingLevel: number;
  sections: {
    /** Cards drawn as images, two to a row. */
    activity: {
      enabled: boolean;
      title: string;
      years: number;
      cards: ActivityCard[];
      /** The numbers of every year under the cards, as a table that opens on a click. */
      table: boolean;
    };
    recent: {
      enabled: boolean;
      title: string;
      style: "list" | "cards" | "images";
      limit: number;
      show: Show[];
    };
    projects: {
      enabled: boolean;
      title: string;
      style: "compact" | "list" | "columns";
      /** Leave out repositories without a push for longer than this. 0 keeps them all. */
      maxAgeDays: number;
      groups: Group[];
    };
    releases: {
      enabled: boolean;
      title: string;
      limit: number;
      maxAgeDays: number;
      prereleases: boolean;
    };
    contributions: {
      enabled: boolean;
      title: string;
      style: "list" | "table" | "images";
      limit: number;
      sinceDays: number;
      minStars: number;
      exclude: string[];
    };
    issues: {
      enabled: boolean;
      title: string;
      style: "list" | "table" | "images";
      limit: number;
      sinceDays: number;
      minStars: number;
      exclude: string[];
    };
    reviews: { enabled: boolean; title: string };
  };
  reviews: {
    enabled: boolean;
    dir: string;
    since: number | null;
    topRepos: number;
    prereleases: boolean;
    /** Cards at the top of each review, drawn as the year ended. */
    cards: ActivityCard[];
    /** The new repositories as a list, or as a card each. */
    style: "list" | "images";
  };
}

export const DEFAULTS: Config = {
  user: "",
  orgs: [],
  exclude: { repos: [], archived: true },
  privateContributions: false,
  descriptionLength: 120,
  headingLevel: 3,
  sections: {
    activity: {
      enabled: true,
      title: "",
      years: 12,
      cards: ["year", "history"],
      table: true,
    },
    recent: {
      enabled: true,
      title: "Recently active",
      style: "list",
      limit: 5,
      show: ["description", "language", "stars", "pushed"],
    },
    projects: {
      enabled: true,
      title: "Projects",
      style: "compact",
      maxAgeDays: 365,
      groups: [],
    },
    releases: {
      enabled: true,
      title: "Latest releases",
      limit: 5,
      maxAgeDays: 365,
      prereleases: false,
    },
    contributions: {
      enabled: true,
      title: "Merged upstream",
      style: "list",
      limit: 6,
      sinceDays: 365,
      minStars: 0,
      exclude: [],
    },
    issues: {
      enabled: true,
      title: "Issues filed",
      style: "list",
      limit: 6,
      sinceDays: 365,
      minStars: 0,
      exclude: [],
    },
    reviews: { enabled: true, title: "Year in review" },
  },
  reviews: {
    enabled: true,
    dir: "reviews",
    since: null,
    topRepos: 10,
    prereleases: false,
    cards: [],
    style: "list",
  },
};

const SHOW: Show[] = ["description", "language", "stars", "pushed", "weeks"];

/** Whether what the config asks for is drawn from the times of the commits. */
export function needsCommitTimes(config: Config): boolean {
  const { recent } = config.sections;
  return recent.enabled && recent.style === "images" && recent.show.includes("weeks");
}
const STYLES = {
  recent: ["list", "cards", "images"],
  projects: ["compact", "list", "columns"],
  contributions: ["list", "table", "images"],
  issues: ["list", "table", "images"],
} as const;

type Plain = Record<string, unknown>;

const isPlain = (value: unknown): value is Plain =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const kind = (value: unknown) => (Array.isArray(value) ? "array" : typeof value);

/** Objects merge key by key; anything else, arrays included, is replaced. */
export function merge<T>(base: T, over: unknown): T {
  if (over === undefined) return base;
  if (!isPlain(base) || !isPlain(over)) return over as T;
  const out: Plain = { ...base };
  for (const [key, value] of Object.entries(over)) out[key] = merge(base[key], value);
  return out as T;
}

/** Options that the defaults do not know, or that have the wrong type. */
function problems(shape: unknown, value: unknown, path = ""): string[] {
  if (!isPlain(shape) || !isPlain(value)) return [];
  return Object.entries(value).flatMap(([key, given]) => {
    const at = `${path}${key}`;
    if (!(key in shape)) return [`${at}: unknown option`];
    const expected = shape[key];
    if (isPlain(expected)) {
      return isPlain(given) ? problems(expected, given, `${at}.`) : [`${at}: expected an object`];
    }
    if (expected === null || given === null || kind(expected) === kind(given)) return [];
    return [`${at}: expected ${kind(expected)}, got ${kind(given)}`];
  });
}

/** Lays the given options over the defaults, and refuses the ones it cannot read. */
export function parseConfig(raw: unknown): Config {
  if (!isPlain(raw)) throw new Error("profile.config.json must hold an object");
  const found = problems(DEFAULTS, raw);
  // The checks below read the merged options, so their shape has to be right first.
  if (found.length) throw new Error(`profile.config.json:\n  ${found.join("\n  ")}`);
  const config = merge(DEFAULTS, raw);

  const { activity, recent, projects } = config.sections;
  for (const card of activity.cards) {
    if (!(ACTIVITY_CARDS as readonly string[]).includes(card)) {
      found.push(`sections.activity.cards: "${card}" is not one of ${ACTIVITY_CARDS.join(", ")}`);
    }
  }
  for (const item of recent.show) {
    if (!SHOW.includes(item)) {
      found.push(`sections.recent.show: "${item}" is not one of ${SHOW.join(", ")}`);
    }
  }
  for (const [name, styles] of Object.entries(STYLES)) {
    const { style } = config.sections[name as keyof typeof STYLES];
    if (!(styles as readonly string[]).includes(style)) {
      found.push(`sections.${name}.style: "${style}" is not one of ${styles.join(", ")}`);
    }
  }
  projects.groups.forEach((group, i) => {
    if (!isPlain(group) || typeof group.title !== "string") {
      found.push(`sections.projects.groups[${i}]: needs a title`);
    }
  });
  for (const card of config.reviews.cards) {
    if (!(ACTIVITY_CARDS as readonly string[]).includes(card)) {
      found.push(`reviews.cards: "${card}" is not one of ${ACTIVITY_CARDS.join(", ")}`);
    }
  }
  if (!["list", "images"].includes(config.reviews.style)) {
    found.push(`reviews.style: "${config.reviews.style}" is not one of list, images`);
  }
  if (config.reviews.since !== null && typeof config.reviews.since !== "number") {
    found.push("reviews.since: expected a year or null");
  }

  if (found.length) throw new Error(`profile.config.json:\n  ${found.join("\n  ")}`);
  return config;
}
