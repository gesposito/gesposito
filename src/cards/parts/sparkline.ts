"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { share } from "./share.ts";

type SparklineOptions = {
  /** The values, in order. */
  values?: number[];
};

const series = (options: SparklineOptions) => ({
  values: options.values ?? [],
});

/** A small chart without axes: a point per value, as tall as its share of the largest. */
const sparkline = definePrimitive({
  name: "sparkline",
  options: { values: "value" },
  state: series,
  sync: series,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    point: slot<{ index?: number }>({
      props: { index: "number" },
      attrs: (state, part) => {
        const value = state.values[part.props.index ?? 0] ?? 0;
        const peak = Math.max(0, ...state.values);
        return {
          "data-empty": value <= 0 ? "" : undefined,
          "data-peak": value > 0 && value === peak ? "" : undefined,
          style: css({
            "--sparkline-size": value > 0 ? share(value, peak) : undefined,
          }),
        };
      },
    }),
  }),
});

const { Root: Sparkline, Point: SparklinePoint } = createParts(sparkline, {
  root: "span",
  point: "i",
});

export { Sparkline, type SparklineOptions, SparklinePoint, sparkline };
