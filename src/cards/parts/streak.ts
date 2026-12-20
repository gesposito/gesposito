"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { level } from "./share.ts";

type StreakOptions = {
  /** A count per day, oldest first. The last one is today. */
  values?: number[];
  /** Where each shade starts, lightest first. */
  steps?: number[];
};

interface Run {
  /** How many days in a row, up to today, had something. */
  length: number;
  /** The last day of the run: today, or yesterday while today has nothing yet. */
  end: number;
}

/** The run of days that is still going. A day that is not over does not break it. */
function currentRun(values: readonly number[]): Run {
  let end = values.length - 1;
  if (end > 0 && !values[end]) end--;
  let length = 0;
  while (end - length >= 0 && (values[end - length] ?? 0) > 0) length++;
  return { length, end };
}

const days = (options: StreakOptions) => ({
  values: options.values ?? [],
  steps: options.steps ?? [1],
});

/** A strip of days, one mark each, that knows which ones belong to the current run. */
const streak = definePrimitive({
  name: "streak",
  options: { values: "value", steps: "value" },
  state: days,
  sync: days,
  api: () => ({}),
  slots: (slot) => ({
    root: slot<{}, { current: number; active: number }>({
      role: "img",
      state: (state) => ({
        current: currentRun(state.values).length,
        active: state.values.filter((value) => value > 0).length,
      }),
      attrs: (state) => ({
        style: css({ "--streak-days": String(state.values.length) }),
      }),
    }),
    day: slot<{ index?: number }>({
      props: { index: "number" },
      attrs: (state, part) => {
        const index = part.props.index ?? 0;
        const value = state.values[index] ?? 0;
        const run = currentRun(state.values);
        return {
          "data-level": String(level(value, state.steps)),
          "data-current":
            index <= run.end && index > run.end - run.length ? "" : undefined,
          "data-today": index === state.values.length - 1 ? "" : undefined,
        };
      },
    }),
  }),
});

const { Root: Streak, Day: StreakDay } = createParts(streak, {
  root: "div",
  day: "i",
});

export { currentRun, Streak, StreakDay, type StreakOptions, streak };
