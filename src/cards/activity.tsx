// The cards of the activity section. Each one takes numbers and returns what to
// draw and what to say instead: the label is the card for whoever cannot see it.

import {
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from "@ui-sdk/react/meter";
import { Separator } from "@ui-sdk/react/separator";
import {
  Waterfall,
  WaterfallBar,
  type WaterfallData,
  WaterfallRow,
  WaterfallRowHeader,
} from "@ui-sdk/react/waterfall";
import type { ReactNode } from "react";

import { number, plural } from "../format.ts";
import type { YearTotals } from "../github.ts";
import {
  DAY_STEPS,
  dayDate,
  elapsedDays,
  historyLabel,
  type LanguageShare,
  niceTicks,
  type RecentDays,
  type Records,
  type RepoCommits,
  type RepoYear,
  type Span,
  type Versus,
  WEEK_STEPS,
  WEEKDAYS,
  weekly,
  yearLabel,
  type YearStats,
} from "../stats.ts";
import {
  ColumnChart,
  ColumnChartAxis,
  ColumnChartColumn,
  ColumnChartLabel,
  ColumnChartPlot,
  ColumnChartSegment,
  ColumnChartTick,
} from "./parts/column-chart.ts";
import { Dial, DialHole, DialRing, DialTick } from "./parts/dial.ts";
import {
  Heatmap,
  HeatmapCell,
  HeatmapGrid,
  HeatmapHeader,
  HeatmapLegend,
  HeatmapRow,
} from "./parts/heatmap.ts";
import {
  SegmentedMeter,
  SegmentedMeterSegment,
} from "./parts/segmented-meter.ts";
import {
  type Change,
  changeOf,
  Stat,
  StatChange,
  StatLabel,
  StatNote,
  StatValue,
} from "./parts/stat.ts";
import { currentRun, Streak, StreakDay } from "./parts/streak.ts";
import {
  Treemap,
  TreemapBranch,
  TreemapLabel,
  treemapLayout,
  TreemapLeaf,
  type TreemapNode,
  TreemapValue,
} from "./parts/treemap.ts";

export interface Drawn {
  /** The class of the card, which its styles hang from. */
  name: string;
  node: ReactNode;
  label: string;
}

const DAY = 86400000;

const shortDate = (date: Date) =>
  date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const percent = (part: number, whole: number) =>
  whole > 0 ? (part / whole) * 100 : 0;

/** The months of a year as a row under a plot, each as wide as it is long. */
function Months({ year }: { year: number }) {
  const months = Array.from({ length: 12 }, (_, month) => ({
    letter: "JFMAMJJASOND"[month],
    days: new Date(Date.UTC(year, month + 1, 0)).getUTCDate(),
  }));
  return (
    <div className="months" aria-hidden="true">
      {months.map(({ letter, days }, month) => (
        <span key={month} style={{ flexGrow: days }}>
          {letter}
        </span>
      ))}
    </div>
  );
}

function Key({
  part,
  name,
  value,
}: {
  part: string;
  name: string;
  value?: number;
}) {
  return (
    <span className="key">
      <i className={part} />
      {name}
      {value === undefined ? null : <b>{number(value)}</b>}
    </span>
  );
}

/** This year so far: the total, how it splits, and four numbers under it. */
export function yearCard(stats: YearStats, withPrivate: boolean): Drawn {
  const tiles: [number, string][] = [
    [stats.commits, "Public commits"],
    [stats.prs, "Public PRs"],
    [stats.newRepos, "New repos"],
    [stats.mergedUpstream, "Merged upstream"],
  ];
  const node = (
    <>
      <div className="head">
        <span className="kicker">Contributions in {stats.year}</span>
      </div>
      <div className="figure">{number(stats.total)}</div>
      {withPrivate && stats.total > 0 ? (
        <>
          <SegmentedMeter
            className="split"
            total={stats.total}
            aria-label={`${number(stats.public)} public, ${number(stats.private)} private`}
          >
            <SegmentedMeterSegment value={stats.public} color="var(--public)" />
            <SegmentedMeterSegment
              value={stats.private}
              color="var(--private)"
            />
          </SegmentedMeter>
          <div className="keys">
            <Key part="public" name="Public" value={stats.public} />
            <Key part="private" name="Private" value={stats.private} />
          </div>
        </>
      ) : null}
      <Separator />
      <div className="tiles">
        {tiles.map(([value, label]) => (
          <Stat key={label} value={value}>
            <StatValue>{number(value)}</StatValue>
            <StatLabel>{label}</StatLabel>
          </Stat>
        ))}
      </div>
    </>
  );
  return { name: "year", node, label: yearLabel(stats, withPrivate) };
}

/** Every year as a column, private contributions stacked on the public ones. */
export function historyCard(
  totals: YearTotals[],
  withPrivate: boolean,
  table = true,
): Drawn {
  const sum = (t: YearTotals) => t.public + t.private;
  const ticks = niceTicks(Math.max(0, ...totals.map(sum)));
  const top = ticks.at(-1) ?? 1;
  const tick = (value: number) =>
    top >= 10000 && value > 0 ? `${value / 1000}K` : number(value);
  const tallest = totals.reduce<YearTotals | null>(
    (best, t) => (sum(t) > (best ? sum(best) : 0) ? t : best),
    null,
  );
  const lastYear = totals.at(-1)?.year ?? 0;
  const node = (
    <>
      <div className="head">
        <span className="kicker">Contributions by year</span>
        {withPrivate ? (
          <span className="keys">
            <Key part="public" name="Public" />
            <Key part="private" name="Private" />
          </span>
        ) : null}
      </div>
      <ColumnChart
        max={top}
        steps={ticks.length - 1}
        aria-label="Contributions by year"
      >
        <ColumnChartAxis>
          {ticks.toReversed().map((value) => (
            <ColumnChartTick key={value}>{tick(value)}</ColumnChartTick>
          ))}
        </ColumnChartAxis>
        <ColumnChartPlot>
          {totals.map((t) => (
            <ColumnChartColumn key={t.year} highlighted={t === tallest}>
              {t === tallest ? (
                <ColumnChartLabel>{number(sum(t))}</ColumnChartLabel>
              ) : null}
              {t.private > 0 ? (
                <ColumnChartSegment value={t.private} series="private" />
              ) : null}
              {t.public > 0 ? (
                <ColumnChartSegment value={t.public} series="public" />
              ) : null}
            </ColumnChartColumn>
          ))}
        </ColumnChartPlot>
      </ColumnChart>
      <div className="years">
        {totals.map((t) => (
          // Every other year is named, counting back from the last one.
          <span key={t.year}>
            {(lastYear - t.year) % 2 === 0 ? t.year : ""}
          </span>
        ))}
      </div>
    </>
  );
  return {
    name: "history",
    node,
    label: historyLabel(totals, withPrivate, table),
  };
}

export interface YearDays {
  year: number;
  days: number[];
}

/** Every week of every year as a cell, darker for more. */
export function heatmapCard(years: YearDays[], now: Date): Drawn | null {
  const rows = years.filter((y) => y.days.length);
  const first = rows[0];
  const last = rows.at(-1);
  if (!first || !last) return null;
  // Under ten pixels a row, a year on every row would not fit.
  const every = rows.length > 12 ? 2 : 1;
  const node = (
    <Heatmap
      steps={WEEK_STEPS}
      aria-label={`Contributions per week, ${first.year} to ${last.year}`}
    >
      <div className="head">
        <span className="kicker">Week by week since {first.year}</span>
        <HeatmapLegend className="key">
          Less
          {[0, 1, 2, 3, 4, 5].map((level) => (
            <HeatmapCell key={level} level={level} />
          ))}
          More
        </HeatmapLegend>
      </div>
      <HeatmapGrid>
        {rows.map(({ year, days }) => {
          const weeks = weekly(days);
          const begun = Math.ceil(elapsedDays(year, days.length, now) / 7);
          return (
            <HeatmapRow key={year}>
              <HeatmapHeader>
                {(last.year - year) % every === 0 ? year : ""}
              </HeatmapHeader>
              {weeks.map((count, week) => (
                <HeatmapCell
                  key={week}
                  value={week < begun ? count : undefined}
                />
              ))}
            </HeatmapRow>
          );
        })}
      </HeatmapGrid>
      <Months year={last.year} />
    </Heatmap>
  );
  const busiest = rows.reduce(
    (best, y) => (total(y.days) > total(best.days) ? y : best),
    first,
  );
  const label = `Contributions week by week, ${first.year} to ${last.year}, as a grid with a row per year and a darker cell for a busier week. The busiest year is ${busiest.year}.`;
  return { name: "heatmap", node, label };
}

const total = (days: number[]) => days.reduce((sum, n) => sum + n, 0);

/** The weeks of one year as columns. */
export function skylineCard(
  year: number,
  days: number[],
  now: Date,
): Drawn | null {
  const weeks = weekly(days.slice(0, elapsedDays(year, days.length, now)));
  const max = Math.max(0, ...weeks);
  if (max <= 0) return null;
  const peak = weeks.indexOf(max);
  const from = shortDate(dayDate(year, peak * 7));
  const length = Math.ceil(days.length / 7);
  const node = (
    <>
      <div className="head">
        <span className="kicker">{year}, week by week</span>
        <span className="note">
          Peak <b>{number(max)}</b> in the week of {from}
        </span>
      </div>
      <ColumnChart max={max} aria-label={`Contributions per week in ${year}`}>
        <ColumnChartPlot>
          {Array.from({ length }, (_, week) => (
            <ColumnChartColumn
              key={week}
              value={weeks[week] ?? 0}
              highlighted={week === peak}
            />
          ))}
        </ColumnChartPlot>
      </ColumnChart>
      <Months year={year} />
    </>
  );
  const label = `Contributions in ${year}, week by week. The busiest week began on ${from}, with ${plural(max, "contribution")}.`;
  return { name: "skyline", node, label };
}

/** How the contributions of a year fall on the days of the week. */
export function rhythmCard(year: number, totals: number[]): Drawn | null {
  const sum = total(totals);
  const max = Math.max(0, ...totals);
  if (sum <= 0) return null;
  const peak = totals.indexOf(max);
  const share = (count: number) => `${Math.round(percent(count, sum))}%`;
  const node = (
    <>
      <div className="head">
        <span className="kicker">{year}, by day of the week</span>
      </div>
      {/* The tallest column stops short of the top, where its share is written. */}
      <ColumnChart
        max={max / 0.82}
        aria-label={`Contributions in ${year} by day of the week`}
      >
        <ColumnChartPlot>
          {totals.map((count, day) => (
            <ColumnChartColumn key={day} highlighted={day === peak}>
              <ColumnChartLabel>{share(count)}</ColumnChartLabel>
              <ColumnChartSegment value={count} />
            </ColumnChartColumn>
          ))}
        </ColumnChartPlot>
      </ColumnChart>
      <div className="days" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
    </>
  );
  const parts = totals.map((count, day) => `${WEEKDAYS[day]} ${share(count)}`);
  const label = `Contributions in ${year} by day of the week: ${parts.join(", ")}.`;
  return { name: "rhythm", node, label };
}

/** The best day, the longest streak, the busiest week, and how many days had something. */
export function recordsCard(year: number, found: Records): Drawn | null {
  const { best, streak, week, active, elapsed } = found;
  if (!best || !streak || !week) return null;
  const range =
    streak.length > 1
      ? `${shortDate(streak.from)} to ${shortDate(streak.to)}`
      : shortDate(streak.to);
  const node = (
    <>
      <div className="head">
        <span className="kicker">Records of {year}</span>
      </div>
      <div className="tally">
        <Stat value={best.count}>
          <StatLabel>Best day</StatLabel>
          <StatValue>{number(best.count)}</StatValue>
          <StatNote>{shortDate(best.date)}</StatNote>
        </Stat>
        <Stat value={streak.length}>
          <StatLabel>Longest streak</StatLabel>
          <StatValue>
            {number(streak.length)}{" "}
            <small>{streak.length === 1 ? "day" : "days"}</small>
          </StatValue>
          <StatNote>{range}</StatNote>
        </Stat>
        <Stat value={week.count}>
          <StatLabel>Busiest week</StatLabel>
          <StatValue>{number(week.count)}</StatValue>
          <StatNote>from {shortDate(week.from)}</StatNote>
        </Stat>
        <Stat value={active}>
          <StatLabel>Active days</StatLabel>
          <StatValue>
            {number(active)} <small>of {number(elapsed)}</small>
          </StatValue>
          <Meter value={active} max={elapsed} aria-label="Active days">
            <MeterTrack>
              <MeterIndicator />
            </MeterTrack>
          </Meter>
        </Stat>
      </div>
    </>
  );
  const label = `Records of ${year}. Best day: ${plural(best.count, "contribution")} on ${shortDate(best.date)}. Longest streak: ${plural(streak.length, "day")}, ${range}. Busiest week: ${plural(week.count, "contribution")}, from ${shortDate(week.from)}. Active on ${number(active)} of ${plural(elapsed, "day")}.`;
  return { name: "records", node, label };
}

/** Where the public commits of the year went: a meter per repository. */
export function reposCard(year: number, repos: RepoCommits[]): Drawn | null {
  const top = repos[0];
  if (!top) return null;
  const node = (
    <>
      <div className="head">
        <span className="kicker">Public commits in {year}</span>
        <span className="note">by repository</span>
      </div>
      <div className="ranks">
        {repos.map((repo) => (
          <Meter
            key={repo.url}
            value={repo.commits}
            max={top.commits}
            format={number}
          >
            <MeterLabel>{repo.label}</MeterLabel>
            <MeterValue />
            <MeterTrack>
              <MeterIndicator />
            </MeterTrack>
          </Meter>
        ))}
      </div>
    </>
  );
  const parts = repos.map((repo) => `${repo.label} ${number(repo.commits)}`);
  const label = `Public commits in ${year} by repository: ${parts.join(", ")}.`;
  return { name: "repos", node, label };
}

/** The public commits of the year by language: one bar cut in parts, and a list. */
export function languagesCard(
  year: number,
  shares: LanguageShare[],
): Drawn | null {
  const sum = shares.reduce((n, s) => n + s.commits, 0);
  if (sum <= 0) return null;
  const share = (s: LanguageShare) => {
    const value = percent(s.commits, sum);
    return value > 0 && value < 1 ? "<1%" : `${Math.round(value)}%`;
  };
  const colour = (s: LanguageShare) =>
    s.color ? { background: s.color } : undefined;
  const node = (
    <>
      <div className="head">
        <span className="kicker">Public commits in {year}</span>
        <span className="note">by language of the repository</span>
      </div>
      <SegmentedMeter
        className="mix"
        total={sum}
        aria-label={`Commits by language in ${year}`}
      >
        {shares.map((s) => (
          <SegmentedMeterSegment
            key={s.name}
            value={s.commits}
            color={s.color ?? undefined}
          />
        ))}
      </SegmentedMeter>
      <ul className="shares">
        {shares.map((s) => (
          <li key={s.name}>
            <i style={colour(s)} />
            <span>{s.name}</span>
            <em>{number(s.commits)}</em>
            <b>{share(s)}</b>
          </li>
        ))}
      </ul>
    </>
  );
  const parts = shares.map((s) => `${s.name} ${share(s)}`);
  const label = `Public commits in ${year} by the language of their repository: ${parts.join(", ")}.`;
  return { name: "languages", node, label };
}

/** The repositories created in the year, each a bar from its first day to its latest push. */
export function spansCard(
  year: number,
  spans: Span[],
  limit = 13,
): Drawn | null {
  if (!spans.length) return null;
  // When there are too many, the ones that lasted longest stay.
  const kept = spans
    .toSorted((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, limit)
    .sort((a, b) => a.from - b.from);
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const items: WaterfallData = kept.map((span) => ({
    value: span.name,
    label: span.name,
    start: span.from * DAY,
    duration: (span.to - span.from + 1) * DAY,
  }));
  const day = (ms: number) => shortDate(dayDate(year, Math.round(ms / DAY)));
  const node = (
    <>
      <div className="head">
        <span className="kicker">New repositories, {year}</span>
        <span className="note">
          <b>{number(spans.length)}</b> created, to their latest push
        </span>
      </div>
      <Waterfall
        aria-label={`New repositories of ${year}`}
        items={items}
        range={[0, length * DAY]}
        getBarLabel={(item) =>
          `${day(item.start)} to ${day(item.start + item.duration - DAY)}`
        }
      >
        {items.map((item) => (
          <WaterfallRow key={item.value} value={item.value}>
            <WaterfallRowHeader>{item.label}</WaterfallRowHeader>
            <WaterfallBar />
          </WaterfallRow>
        ))}
      </Waterfall>
      <Months year={year} />
    </>
  );
  const parts = kept.map(
    (span) => `${span.name} from ${shortDate(dayDate(year, span.from))}`,
  );
  const label = `${plural(spans.length, "repository", "repositories")} created in ${year}: ${parts.join(", ")}.`;
  return { name: "spans", node, label };
}

/** How a change reads: a share while it is small, a multiple once it is not. */
function changeText(change: Change, value: number, previous: number): string {
  if (change.trend === "flat") return "the same";
  if (change.ratio === null) return change.trend;
  if (value >= previous * 3)
    return `${(value / previous).toFixed(1).replace(/\.0$/, "")}×`;
  return `${Math.round(Math.abs(change.ratio) * 100)}%`;
}

/** This year so far, against last year by the same day. */
export function versusCard(found: Versus | null): Drawn | null {
  if (!found) return null;
  const { year, upTo, stats } = found;
  const node = (
    <>
      <div className="head">
        <span className="kicker">{year} so far</span>
        <span className="note">
          against {year - 1} by {shortDate(upTo)}
        </span>
      </div>
      <div className="tally">
        {stats.map(({ label, value, previous }) => (
          <Stat key={label} value={value} previous={previous}>
            <StatLabel>{label}</StatLabel>
            <StatValue>{number(value)}</StatValue>
            <StatNote>
              <StatChange>
                {(change) => changeText(change, value, previous)}
              </StatChange>
              {value === previous ? null : <>from {number(previous)}</>}
            </StatNote>
          </Stat>
        ))}
      </div>
    </>
  );
  const parts = stats.map(({ label, value, previous }) => {
    const { trend } = changeOf(value, previous);
    const moved =
      trend === "flat" ? "the same as" : `${trend} from ${number(previous)}`;
    return `${label}: ${number(value)}, ${moved} then`;
  });
  const label = `${year} so far, against ${year - 1} by ${shortDate(upTo)}. ${parts.join(". ")}.`;
  return { name: "versus", node, label };
}

// The room of the plot in a card, which decides where the treemap is cut.
const PLOT = { width: 358, height: 146 };

/** Where the public commits of the year went, as boxes with the area of their share. */
export function treemapCard(
  year: number,
  repos: RepoCommits[],
  limit = 9,
): Drawn | null {
  const kept = repos.slice(0, limit);
  const rest = repos.slice(limit);
  const others = rest.reduce((sum, repo) => sum + repo.commits, 0);
  const items = kept.map((repo) => ({ value: repo.commits, item: repo.label }));
  if (others > 0)
    items.push({ value: others, item: `${number(rest.length)} more` });
  const tree = treemapLayout(items, PLOT.width, PLOT.height);
  if (!tree) return null;
  const sum = items.reduce((total, item) => total + item.value, 0);
  const box = (node: TreemapNode<string>): ReactNode => {
    if (node.kind === "branch") {
      const [first, second] = node.children;
      return (
        <TreemapBranch value={node.value} orientation={node.orientation}>
          {box(first)}
          {box(second)}
        </TreemapBranch>
      );
    }
    // A box too small for its name goes without, and the label of the card has it.
    const named = node.width >= 44 && node.height >= 22;
    const counted = named && node.height >= 40;
    return (
      <TreemapLeaf value={node.value} className={named ? undefined : "bare"}>
        {named ? <TreemapLabel>{node.item}</TreemapLabel> : null}
        {counted ? <TreemapValue>{number(node.value)}</TreemapValue> : null}
      </TreemapLeaf>
    );
  };
  const node = (
    <>
      <div className="head">
        <span className="kicker">Public commits in {year}</span>
        <span className="note">
          <b>{number(sum)}</b> across{" "}
          {plural(repos.length, "repository", "repositories")}
        </span>
      </div>
      <Treemap
        max={items[0]?.value ?? 0}
        aria-label={`Commits by repository in ${year}`}
      >
        {box(tree)}
      </Treemap>
    </>
  );
  const parts = items.map((item) => `${item.item} ${number(item.value)}`);
  const label = `Public commits in ${year} by repository, as boxes sized by their share of ${number(sum)}: ${parts.join(", ")}.`;
  return { name: "treemap", node, label };
}

/** The last days as a strip of marks, and the run that is still going. */
export function streakCard(recent: RecentDays | null): Drawn | null {
  if (!recent) return null;
  const { from, values } = recent;
  const run = currentRun(values).length;
  const active = values.filter((value) => value > 0).length;
  const node = (
    <Streak
      values={values}
      steps={DAY_STEPS}
      aria-label={`The last ${values.length} days`}
    >
      {({ current }) => (
        <>
          <div className="head">
            <span className="kicker">Last {values.length} days</span>
            <span className="note">
              <b>{number(active)}</b> with a contribution
            </span>
          </div>
          <div className="figure">
            {number(current)}{" "}
            <small>{current === 1 ? "day" : "days"} in a row</small>
          </div>
          <div className="strip">
            {values.map((_, day) => (
              <StreakDay key={day} index={day} />
            ))}
          </div>
          <div className="ends">
            <span>{shortDate(from)}</span>
            <span>Today</span>
          </div>
        </>
      )}
    </Streak>
  );
  const label = `The last ${plural(values.length, "day")}, from ${shortDate(from)}: ${plural(active, "day")} with a contribution, and ${plural(run, "day")} in a row up to today.`;
  return { name: "streak", node, label };
}

/**
 * The repositories with the most public commits, around the year: a ring each,
 * drawn from the day it was created to its latest push, and its commits beside.
 */
/** The repositories a dial has no ring for, taken together. */
export interface DialRest {
  repos: number;
  commits: number;
}

export function dialCard(
  year: number,
  repos: RepoYear[],
  total: number,
  rest: DialRest = { repos: 0, commits: 0 },
): Drawn | null {
  const top = repos[0];
  if (!top) return null;
  const length = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const day = (index: number) => shortDate(dayDate(year, index));
  // The first repository is the outermost ring, and each one holds the next.
  const rings = repos.reduceRight<ReactNode>(
    (inner, repo) => (
      <DialRing
        from={repo.span?.from}
        to={repo.span ? repo.span.to + 1 : undefined}
      >
        {inner}
      </DialRing>
    ),
    <DialHole>
      <b>{number(total)}</b>
      <span>commits</span>
    </DialHole>,
  );
  const node = (
    <>
      <div className="head">
        <span className="kicker">Public commits in {year}</span>
        <span className="note">by repository, outer ring first</span>
      </div>
      <div className="clock">
        <Dial
          max={length}
          least={5}
          aria-label={`When each repository was worked on in ${year}`}
        >
          <DialTick side="top">J</DialTick>
          <DialTick side="left">O</DialTick>
          {rings}
          <DialTick side="right">A</DialTick>
          <DialTick side="bottom">J</DialTick>
        </Dial>
        <div className="ranks">
          {repos.map((repo) => (
            <Meter
              key={repo.url}
              value={repo.commits}
              max={top.commits}
              format={number}
            >
              <MeterLabel>{repo.label}</MeterLabel>
              <MeterValue />
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>
          ))}
          {rest.repos > 0 ? (
            <Meter
              className="rest"
              value={rest.commits}
              max={top.commits}
              format={number}
            >
              <MeterLabel>{number(rest.repos)} more</MeterLabel>
              <MeterValue />
              <MeterTrack>
                <MeterIndicator />
              </MeterTrack>
            </Meter>
          ) : null}
        </div>
      </div>
    </>
  );
  const others =
    rest.repos > 0
      ? `; and ${plural(rest.repos, "more repository", "more repositories")} with ${plural(rest.commits, "commit")}`
      : "";
  const parts = repos.map(({ label, commits, span }) => {
    const when = span ? `, ${day(span.from)} to ${day(span.to)}` : "";
    return `${label} ${number(commits)}${when}`;
  });
  const label = `Public commits in ${year}, ${number(total)} in all, by repository, with the days each one was worked on, from the day it was created to its latest push: ${parts.join("; ")}${others}.`;
  return { name: "dial", node, label };
}
