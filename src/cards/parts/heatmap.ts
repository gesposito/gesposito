"use client";

import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { level } from "./share.ts";

type HeatmapOptions = {
  /** Where each shade starts, lightest first: a value under the first one has none. */
  steps?: number[];
};

const shades = (options: HeatmapOptions) => ({ steps: options.steps ?? [1] });

/**
 * Rows of cells, each shaded by its value. A cell without a value is one that
 * has not happened yet, and a cell with a `level` shows that shade as it is,
 * which is what a legend needs.
 */
const heatmap = definePrimitive({
  name: "heatmap",
  options: { steps: "value" },
  state: shades,
  sync: shades,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    legend: slot({}),
    grid: slot({}),
    row: slot({}),
    header: slot({}),
    cell: slot<{ value?: number; level?: number }>({
      props: { value: "number", level: "number" },
      attrs: (state, part) => {
        const { value, level: given } = part.props;
        if (given === undefined && value === undefined)
          return { "data-pending": "" };
        return {
          "data-level": String(given ?? level(value ?? 0, state.steps)),
        };
      },
    }),
  }),
});

const {
  Root: Heatmap,
  Legend: HeatmapLegend,
  Grid: HeatmapGrid,
  Row: HeatmapRow,
  Header: HeatmapHeader,
  Cell: HeatmapCell,
} = createParts(heatmap, {
  root: "div",
  legend: "span",
  grid: "div",
  row: "div",
  header: "span",
  cell: "i",
});

export {
  Heatmap,
  HeatmapCell,
  HeatmapGrid,
  HeatmapHeader,
  HeatmapLegend,
  type HeatmapOptions,
  HeatmapRow,
  heatmap,
};
