"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { share } from "./share.ts";

type ColumnChartOptions = {
  /** The value at the top of the plot. */
  max?: number;
  /** How many steps the axis has, for the lines behind the columns. */
  steps?: number;
};

type Sized = { value?: number };

const scale = (options: ColumnChartOptions) => ({
  max: options.max ?? 0,
  steps: options.steps ?? 1,
});

const sized = (value: number | undefined, max: number) => ({
  "data-empty": value !== undefined && value <= 0 ? "" : undefined,
  style: css({
    "--column-chart-size": value === undefined ? undefined : share(value, max),
  }),
});

/**
 * Columns on a shared scale. A column with a `value` is a bar itself, and one
 * without holds segments, stacked, each with its own value and series.
 */
const columnChart = definePrimitive({
  name: "column-chart",
  options: { max: "number", steps: "number" },
  state: scale,
  sync: scale,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    axis: slot({}),
    tick: slot({}),
    plot: slot({
      attrs: (state) => ({
        style: css({ "--column-chart-steps": String(state.steps) }),
      }),
    }),
    column: slot<Sized & { highlighted?: boolean }>({
      props: { value: "number", highlighted: "boolean" },
      attrs: (state, part) => ({
        "data-highlighted": part.props.highlighted ? "" : undefined,
        ...sized(part.props.value, state.max),
      }),
    }),
    segment: slot<Sized & { series?: string }>({
      props: { value: "number", series: "string" },
      attrs: (state, part) => ({
        "data-series": part.props.series,
        ...sized(part.props.value ?? 0, state.max),
      }),
    }),
    label: slot({}),
  }),
});

const {
  Root: ColumnChart,
  Axis: ColumnChartAxis,
  Tick: ColumnChartTick,
  Plot: ColumnChartPlot,
  Column: ColumnChartColumn,
  Segment: ColumnChartSegment,
  Label: ColumnChartLabel,
} = createParts(columnChart, {
  root: "div",
  axis: "div",
  tick: "span",
  plot: "div",
  column: "div",
  segment: "i",
  label: "span",
});

export {
  ColumnChart,
  ColumnChartAxis,
  ColumnChartColumn,
  ColumnChartLabel,
  type ColumnChartOptions,
  ColumnChartPlot,
  ColumnChartSegment,
  ColumnChartTick,
  columnChart,
};
