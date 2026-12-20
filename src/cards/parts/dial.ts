"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

type DialOptions = {
  /** What a full turn stands for: 24 for the hours of a day, 365 for the days of a year. */
  max?: number;
  /** The least an arc is drawn with, in degrees, so that a short one can be seen. */
  least?: number;
};

/** Where a mark sits around the dial. */
type Side = "top" | "right" | "bottom" | "left";

const round = (value: number) => Math.round(value * 100) / 100;

const turn = (options: DialOptions) => ({
  max: options.max ?? 0,
  least: options.least ?? 0,
});

/** Where an arc starts and ends, in degrees clockwise from the top. */
function dialArc(
  from: number,
  to: number,
  max: number,
  least = 0,
): [number, number] {
  if (max <= 0) return [0, 0];
  const angle = (value: number) =>
    (Math.min(max, Math.max(0, value)) / max) * 360;
  let start = angle(Math.min(from, to));
  let end = Math.max(angle(Math.max(from, to)), start + least);
  if (end > 360) [start, end] = [Math.max(0, 360 - (end - start)), 360];
  return [round(start), round(end)];
}

/**
 * Rings around one centre, each with an arc from one value to another on a
 * scale that goes once around. A ring holds the next one in, and the last one
 * holds the hole. The arc is a gradient that turns with the angle, in
 * `--dial-fill` over `--dial-track`.
 */
const dial = definePrimitive({
  name: "dial",
  options: { max: "number", least: "number" },
  state: turn,
  sync: turn,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    ring: slot<{ from?: number; to?: number }>({
      props: { from: "number", to: "number" },
      attrs: (state, part) => {
        const { from, to } = part.props;
        if (from === undefined || to === undefined) return { "data-empty": "" };
        const [start, end] = dialArc(from, to, state.max, state.least);
        return {
          style: css({
            "--dial-arc": `conic-gradient(var(--dial-track) ${start}deg, var(--dial-fill) ${start}deg ${end}deg, var(--dial-track) ${end}deg)`,
          }),
        };
      },
    }),
    hole: slot({}),
    tick: slot<{ side?: Side }>({
      props: { side: "string" },
      attrs: (_, part) => ({ "data-side": part.props.side }),
    }),
  }),
});

const {
  Root: Dial,
  Ring: DialRing,
  Hole: DialHole,
  Tick: DialTick,
} = createParts(dial, { root: "div", ring: "div", hole: "div", tick: "span" });

export { Dial, dialArc, DialHole, type DialOptions, DialRing, DialTick, dial };
