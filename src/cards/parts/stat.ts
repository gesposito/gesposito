"use client";

import { definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

type StatOptions = {
  value?: number;
  /** What the value was before, to tell which way it went. */
  previous?: number;
};

type Trend = "up" | "down" | "flat";

interface Change {
  trend: Trend;
  /** How much it moved. */
  delta: number;
  /** The move as a part of what it was before, or null when that was nothing. */
  ratio: number | null;
}

const numbers = (options: StatOptions) => ({
  value: options.value ?? 0,
  previous: options.previous,
});

function changeOf(value: number, previous: number): Change {
  const delta = value - previous;
  return {
    trend: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
    delta,
    ratio: previous > 0 ? delta / previous : null,
  };
}

/** A number with its name and, given what it was before, which way it went. */
const stat = definePrimitive({
  name: "stat",
  options: { value: "number", previous: "number" },
  state: numbers,
  sync: numbers,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({
      attrs: (state) => ({
        "data-trend":
          state.previous === undefined
            ? undefined
            : changeOf(state.value, state.previous).trend,
      }),
    }),
    label: slot({}),
    value: slot({}),
    change: slot<{}, Change>({
      present: (state) => state.previous !== undefined,
      state: (state) => changeOf(state.value, state.previous ?? state.value),
      attrs: (state) => ({
        "data-trend": changeOf(state.value, state.previous ?? state.value)
          .trend,
      }),
    }),
    note: slot({}),
  }),
});

const {
  Root: Stat,
  Label: StatLabel,
  Value: StatValue,
  Change: StatChange,
  Note: StatNote,
} = createParts(stat, {
  root: "div",
  label: "span",
  value: "b",
  change: "span",
  note: "span",
});

export {
  type Change,
  changeOf,
  Stat,
  StatChange,
  StatLabel,
  StatNote,
  type StatOptions,
  StatValue,
  stat,
};
