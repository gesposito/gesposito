import { describe, expect, test } from "bun:test";

import { renderToStaticMarkup } from "react-dom/server";

import {
  ColumnChart,
  ColumnChartColumn,
  ColumnChartPlot,
  ColumnChartSegment,
} from "../src/cards/parts/column-chart.ts";
import {
  Dial,
  dialArc,
  DialHole,
  DialRing,
  DialTick,
} from "../src/cards/parts/dial.ts";
import { Heatmap, HeatmapCell } from "../src/cards/parts/heatmap.ts";
import {
  SegmentedMeter,
  SegmentedMeterSegment,
} from "../src/cards/parts/segmented-meter.ts";
import { level, share } from "../src/cards/parts/share.ts";
import { Sparkline, SparklinePoint } from "../src/cards/parts/sparkline.ts";
import {
  changeOf,
  Stat,
  StatChange,
  StatValue,
} from "../src/cards/parts/stat.ts";
import { currentRun, Streak, StreakDay } from "../src/cards/parts/streak.ts";
import {
  Treemap,
  treemapLayout,
  TreemapLeaf,
  type TreemapNode,
} from "../src/cards/parts/treemap.ts";

// The parts are rendered once, to a string: what they say in their attributes
// is all there is of them in a card.

describe("share and level", () => {
  test("a share is a percentage of the whole, and nothing of nothing", () => {
    expect(share(1, 3)).toBe("33.33%");
    expect(share(5, 0)).toBe("0%");
    expect(share(-2, 10)).toBe("0%");
  });

  test("a level is how many steps a value has reached", () => {
    expect([0, 1, 4, 5, 99].map((value) => level(value, [1, 5, 15]))).toEqual([
      0, 1, 1, 2, 3,
    ]);
  });
});

describe("ColumnChart", () => {
  test("is one image, with a column sized against the top of the scale", () => {
    const html = renderToStaticMarkup(
      <ColumnChart max={200} steps={4} aria-label="Sales">
        <ColumnChartPlot>
          <ColumnChartColumn value={50} highlighted />
          <ColumnChartColumn value={0} />
        </ColumnChartPlot>
      </ColumnChart>,
    );
    expect(html).toStartWith(
      '<div aria-label="Sales" data-slot="column-chart" role="img">',
    );
    expect(html).toContain(
      '<div data-slot="column-chart-plot" style="--column-chart-steps:4">',
    );
    expect(html).toContain(
      '<div data-slot="column-chart-column" data-highlighted="" style="--column-chart-size:25%">',
    );
    expect(html).toContain('data-empty="" style="--column-chart-size:0%"');
  });

  test("a column without a value holds segments, each with its series", () => {
    const html = renderToStaticMarkup(
      <ColumnChart max={100}>
        <ColumnChartColumn>
          <ColumnChartSegment value={30} series="b" />
          <ColumnChartSegment value={60} series="a" />
        </ColumnChartColumn>
      </ColumnChart>,
    );
    expect(html).toContain('<div data-slot="column-chart-column"><i');
    expect(html).toContain('data-series="b" style="--column-chart-size:30%"');
    expect(html).toContain('data-series="a" style="--column-chart-size:60%"');
  });
});

describe("Heatmap", () => {
  const cell = (props: { value?: number; level?: number }) =>
    renderToStaticMarkup(
      <Heatmap steps={[1, 10, 100]}>
        <HeatmapCell {...props} />
      </Heatmap>,
    );

  test("a cell takes the shade its value has reached", () => {
    expect(cell({ value: 0 })).toContain(
      'data-slot="heatmap-cell" data-level="0"',
    );
    expect(cell({ value: 10 })).toContain('data-level="2"');
    expect(cell({ value: 5000 })).toContain('data-level="3"');
  });

  test("a cell without a value has not happened, and one with a level is that shade", () => {
    expect(cell({})).toContain('data-slot="heatmap-cell" data-pending=""');
    expect(cell({ level: 2 })).toContain('data-level="2"');
  });
});

describe("SegmentedMeter", () => {
  test("a segment carries its value, its share and its colour", () => {
    const html = renderToStaticMarkup(
      <SegmentedMeter total={8} aria-label="Split">
        <SegmentedMeterSegment value={6} color="#123456" />
        <SegmentedMeterSegment value={0} />
      </SegmentedMeter>,
    );
    expect(html).toContain(
      'style="--segmented-meter-value:6;--segmented-meter-share:75%;--segmented-meter-color:#123456"',
    );
    expect(html).toContain(
      'data-empty="" style="--segmented-meter-value:0;--segmented-meter-share:0%"',
    );
  });
});

describe("Stat", () => {
  test("which way a number went, by how much, and against what", () => {
    expect(changeOf(150, 100)).toEqual({ trend: "up", delta: 50, ratio: 0.5 });
    expect(changeOf(50, 100)).toEqual({
      trend: "down",
      delta: -50,
      ratio: -0.5,
    });
    expect(changeOf(7, 7)).toEqual({ trend: "flat", delta: 0, ratio: 0 });
    expect(changeOf(7, 0)).toEqual({ trend: "up", delta: 7, ratio: null });
  });

  test("the change is told to the markup and to what is inside", () => {
    const html = renderToStaticMarkup(
      <Stat value={150} previous={100}>
        <StatValue>150</StatValue>
        <StatChange>{({ delta }) => `+${delta}`}</StatChange>
      </Stat>,
    );
    expect(html).toBe(
      '<div data-slot="stat" data-trend="up"><b data-slot="stat-value">150</b><span data-slot="stat-change" data-trend="up">+50</span></div>',
    );
  });

  test("with nothing to compare with, there is no change to show", () => {
    const html = renderToStaticMarkup(
      <Stat value={150}>
        <StatChange>gone</StatChange>
      </Stat>,
    );
    expect(html).toBe('<div data-slot="stat"></div>');
  });
});

describe("treemapLayout", () => {
  const items = [1, 6, 3, 2].map((value) => ({ value, item: `#${value}` }));
  const leaves = (
    node: TreemapNode<string> | null,
  ): Extract<TreemapNode<string>, { kind: "leaf" }>[] =>
    !node ? [] : node.kind === "leaf" ? [node] : node.children.flatMap(leaves);

  test("every item gets a box with the area of its value", () => {
    const boxes = leaves(treemapLayout(items, 200, 100));
    expect(boxes.map((box) => box.item)).toEqual(["#6", "#3", "#2", "#1"]);
    for (const box of boxes) {
      expect(box.width * box.height).toBeCloseTo((20000 * box.value) / 12);
    }
  });

  test("a box is cut along its longer side", () => {
    const tree = treemapLayout(items, 200, 100);
    expect(tree).toMatchObject({
      kind: "branch",
      orientation: "horizontal",
      value: 12,
    });
    expect(treemapLayout(items, 100, 200)).toMatchObject({
      orientation: "vertical",
    });
    // The half of 3, 2 and 1 is a square, cut side by side, and what is left of it is tall.
    const rest = tree?.kind === "branch" ? tree.children[1] : null;
    expect(rest).toMatchObject({ orientation: "horizontal" });
    expect(rest?.kind === "branch" ? rest.children[1] : null).toMatchObject({
      orientation: "vertical",
    });
  });

  test("what has no value has no box", () => {
    expect(treemapLayout([{ value: 0, item: "none" }], 10, 10)).toBeNull();
    expect(
      treemapLayout([...items, { value: 0, item: "none" }], 10, 10),
    ).toMatchObject({
      value: 12,
    });
    expect(treemapLayout([{ value: 4, item: "one" }], 10, 5)).toEqual({
      kind: "leaf",
      value: 4,
      item: "one",
      width: 10,
      height: 5,
    });
  });

  test("a leaf weighs its value, and is shaded against the largest", () => {
    const html = renderToStaticMarkup(
      <Treemap max={6}>
        <TreemapLeaf value={3} />
      </Treemap>,
    );
    expect(html).toContain(
      '<div data-slot="treemap-leaf" style="--treemap-value:3;--treemap-share:50%">',
    );
  });
});

describe("Streak", () => {
  test("the run that is still going", () => {
    expect(currentRun([0, 1, 2, 3])).toEqual({ length: 3, end: 3 });
    expect(currentRun([1, 0, 0])).toEqual({ length: 0, end: 1 });
    expect(currentRun([])).toEqual({ length: 0, end: -1 });
  });

  test("a day that is not over does not break it", () => {
    expect(currentRun([1, 1, 0, 2, 3, 0])).toEqual({ length: 2, end: 4 });
    expect(currentRun([4])).toEqual({ length: 1, end: 0 });
  });

  test("tells what is inside how long the run is, and each day whether it is in it", () => {
    const values = [3, 0, 1, 8];
    const html = renderToStaticMarkup(
      <Streak values={values} steps={[1, 5]}>
        {({ current, active }) => (
          <>
            <b>
              {current} of {active}
            </b>
            {values.map((_, day) => (
              <StreakDay key={day} index={day} />
            ))}
          </>
        )}
      </Streak>,
    );
    expect(html).toContain("<b>2 of 3</b>");
    expect(html).toContain('<i data-slot="streak-day" data-level="1"></i>');
    expect(html).toContain('<i data-slot="streak-day" data-level="0"></i>');
    expect(html).toContain(
      '<i data-slot="streak-day" data-level="1" data-current=""></i>',
    );
    expect(html).toContain(
      '<i data-slot="streak-day" data-level="2" data-current="" data-today=""></i>',
    );
  });
});

describe("Sparkline", () => {
  test("a point per value, as tall as its share of the largest", () => {
    const values = [2, 0, 8];
    const html = renderToStaticMarkup(
      <Sparkline values={values} aria-label="Trend">
        {values.map((_, i) => (
          <SparklinePoint key={i} index={i} />
        ))}
      </Sparkline>,
    );
    expect(html).toBe(
      '<span aria-label="Trend" data-slot="sparkline" role="img">' +
        '<i data-slot="sparkline-point" style="--sparkline-size:25%"></i>' +
        '<i data-slot="sparkline-point" data-empty=""></i>' +
        '<i data-slot="sparkline-point" data-peak="" style="--sparkline-size:100%"></i>' +
        "</span>",
    );
  });
});

describe("Dial", () => {
  test("an arc is told in degrees, clockwise from the top", () => {
    expect(dialArc(6, 18, 24)).toEqual([90, 270]);
    expect(dialArc(18, 6, 24)).toEqual([90, 270]);
    expect(dialArc(-5, 500, 365)).toEqual([0, 360]);
    expect(dialArc(1, 2, 0)).toEqual([0, 0]);
  });

  test("a short arc is drawn with the least it can be seen with, inside the turn", () => {
    expect(dialArc(100, 101, 360, 5)).toEqual([100, 105]);
    expect(dialArc(359, 360, 360, 5)).toEqual([355, 360]);
  });

  test("a ring holds the next one, and one without an arc says so", () => {
    const html = renderToStaticMarkup(
      <Dial max={24} aria-label="Hours">
        <DialRing from={6} to={12}>
          <DialRing>
            <DialHole>12</DialHole>
          </DialRing>
        </DialRing>
        <DialTick side="top">0</DialTick>
      </Dial>,
    );
    expect(html).toBe(
      '<div aria-label="Hours" data-slot="dial" role="img">' +
        '<div data-slot="dial-ring" style="--dial-arc:conic-gradient(var(--dial-track) 90deg, var(--dial-fill) 90deg 180deg, var(--dial-track) 180deg)">' +
        '<div data-slot="dial-ring" data-empty=""><div data-slot="dial-hole">12</div></div>' +
        "</div>" +
        '<span data-slot="dial-tick" data-side="top">0</span>' +
        "</div>",
    );
  });
});
