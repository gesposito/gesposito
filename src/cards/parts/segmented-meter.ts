"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { share } from "./share.ts";

type SegmentedMeterOptions = {
  /** What the segments are parts of. */
  total?: number;
};

const whole = (options: SegmentedMeterOptions) => ({
  total: options.total ?? 0,
});

/** One bar cut into named parts, each as long as its share of the total. */
const segmentedMeter = definePrimitive({
  name: "segmented-meter",
  options: { total: "number" },
  state: whole,
  sync: whole,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    segment: slot<{ value?: number; color?: string }>({
      props: { value: "number", color: "string" },
      attrs: (state, part) => {
        const value = part.props.value ?? 0;
        return {
          "data-empty": value <= 0 ? "" : undefined,
          style: css({
            "--segmented-meter-value": String(Math.max(0, value)),
            "--segmented-meter-share": share(value, state.total),
            "--segmented-meter-color": part.props.color,
          }),
        };
      },
    }),
  }),
});

const { Root: SegmentedMeter, Segment: SegmentedMeterSegment } = createParts(
  segmentedMeter,
  {
    root: "div",
    segment: "i",
  },
);

export {
  SegmentedMeter,
  type SegmentedMeterOptions,
  SegmentedMeterSegment,
  segmentedMeter,
};
