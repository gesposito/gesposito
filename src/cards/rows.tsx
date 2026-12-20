// The cards that stand for one thing each and link to it: a repository, or a
// project that merged pull requests.

import { Avatar } from "@ui-sdk/react/avatar";
import { Fragment, type ReactNode } from "react";

import { count, counted, date, number, plural, stars } from "../format.ts";
import type { PullRequest, Repo, RepoRef } from "../github.ts";
import type { Drawn } from "./activity.tsx";
import { Sparkline, SparklinePoint } from "./parts/sparkline.ts";

/** Text where `code` between backticks is set as code. */
function rich(text: string): ReactNode[] {
  return text
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 ? <code key={i}>{part.slice(1, -1)}</code> : part,
    );
}

export interface RepoCardOptions {
  label: string;
  /** Any of the `show` of the config, and `created` and `archived` for a review. */
  show: string[];
  /** Public commits this year, when there are any to tell. */
  commits: number;
  /** Its commits per week of the year, shown when `show` has "weeks". */
  weeks?: number[];
  year: number;
  now: Date;
}

/** What a card says of a repository. A review has less to go by than the README. */
export type CardRepo = Pick<
  Repo,
  "description" | "language" | "languageColor" | "stargazerCount" | "pushedAt"
> &
  Partial<Pick<Repo, "createdAt" | "isArchived">>;

export function repoCard(repo: CardRepo, options: RepoCardOptions): Drawn {
  const { label, show, commits, year, now } = options;
  const weeks =
    show.includes("weeks") && options.weeks?.some((n) => n > 0)
      ? options.weeks
      : null;
  const shows = (what: string) => show.includes(what);
  const description =
    shows("description") && repo.description ? repo.description.trim() : "";
  const language = shows("language") ? repo.language : null;
  const starred = shows("stars") && repo.stargazerCount > 0;
  const pushed = shows("pushed") ? `Pushed ${date(repo.pushedAt, now)}` : "";
  const created =
    shows("created") && repo.createdAt
      ? `Created ${date(repo.createdAt, now)}`
      : "";
  const archived = shows("archived") && repo.isArchived ? "Archived" : "";
  const facts = [language, pushed, created, archived].filter(Boolean);
  const node = (
    <>
      <div className="name">
        <b>{label}</b>
        {starred ? <span>{stars(repo.stargazerCount)}</span> : null}
      </div>
      {description ? <p>{rich(description)}</p> : null}
      <div className="meta">
        {language && repo.languageColor ? (
          <i style={{ background: repo.languageColor }} />
        ) : null}
        {facts.map((fact, i) => (
          <Fragment key={fact}>
            {i > 0 ? <span>·</span> : null}
            <span>{fact}</span>
          </Fragment>
        ))}
        {weeks ? (
          <Sparkline values={weeks} aria-label={`Commits per week in ${year}`}>
            {weeks.map((_, week) => (
              <SparklinePoint key={week} index={week} />
            ))}
          </Sparkline>
        ) : null}
        {commits > 0 ? (
          <em>
            {plural(commits, "commit")} in {year}
          </em>
        ) : null}
      </div>
    </>
  );
  const said = [
    description,
    language,
    starred ? counted(repo.stargazerCount, "star") : "",
    pushed,
    created,
    archived,
    commits > 0 ? `${plural(commits, "commit")} in ${year}` : "",
  ].filter(Boolean);
  return {
    name: "repo",
    node,
    label: said.length ? `${label}: ${said.join(". ")}.` : label,
  };
}

export interface UpstreamCardOptions {
  /** The avatar of the owner as a data URI: an image cannot load another one. */
  avatar: string | undefined;
  /** Pull requests merged, or issues filed. */
  kind?: "merged" | "filed";
}

/** A project of others, and what the user brought to it: newest first. */
export function upstreamCard(
  repo: RepoRef,
  items: (Pick<PullRequest, "title"> & { completed?: boolean })[],
  options: UpstreamCardOptions,
): Drawn {
  const kind = options.kind ?? "merged";
  const latest = items[0];
  const node = (
    <>
      {options.avatar ? (
        <Avatar>
          <img data-slot="avatar-image" src={options.avatar} alt="" />
        </Avatar>
      ) : null}
      <div className="text">
        <div className="name">
          <b>{repo.nameWithOwner}</b>
          <span>★ {count(repo.stargazerCount)}</span>
        </div>
        {latest ? <p>{rich(latest.title)}</p> : null}
      </div>
      <div className="count">
        <b>{number(items.length)}</b>
        <span>{kind}</span>
      </div>
    </>
  );
  const completed = items.filter((item) => item.completed).length;
  const what =
    kind === "merged"
      ? `${plural(items.length, "pull request")} merged`
      : `${plural(items.length, "issue")} filed${completed ? `, ${number(completed)} of them closed as completed` : ""}`;
  const label = `${repo.nameWithOwner}, ${counted(repo.stargazerCount, "star")}: ${what}${latest ? `, the latest "${latest.title}"` : ""}.`;
  return { name: "row", node, label };
}
