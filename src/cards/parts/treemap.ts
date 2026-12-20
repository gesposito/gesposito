"use client";

import { css, definePrimitive } from "@ui-sdk/core";
import { createParts } from "@ui-sdk/react/primitive";

import { share } from "./share.ts";

type TreemapOptions = {
  /** The value of the largest leaf, which the others are shaded against. */
  max?: number;
};

type Orientation = "horizontal" | "vertical";

interface Leaf<T> {
  kind: "leaf";
  value: number;
  item: T;
  /** The room it gets, in the units of the size given to the layout. */
  width: number;
  height: number;
}

interface Branch<T> {
  kind: "branch";
  value: number;
  /** Whether its two halves sit side by side or one above the other. */
  orientation: Orientation;
  children: [TreemapNode<T>, TreemapNode<T>];
}

type TreemapNode<T> = Leaf<T> | Branch<T>;

const sum = (items: { value: number }[]) =>
  items.reduce((total, item) => total + item.value, 0);

/**
 * Cuts a rectangle in two again and again, along its longer side, until each
 * piece holds one item and has the area of its value. The pieces are a tree and
 * not a list of positions, so that boxes that grow can lay it out.
 */
function treemapLayout<T>(
  items: { value: number; item: T }[],
  width: number,
  height: number,
): TreemapNode<T> | null {
  const sorted = items
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
  const [only] = sorted;
  if (!only) return null;
  if (sorted.length === 1) return { kind: "leaf", ...only, width, height };

  const total = sum(sorted);
  // The cut that leaves the two halves closest in value.
  let cut = 1;
  let before = only.value;
  for (let i = 1, running = only.value; i < sorted.length - 1; i++) {
    running += sorted[i]?.value ?? 0;
    if (Math.abs(total / 2 - running) >= Math.abs(total / 2 - before)) break;
    cut = i + 1;
    before = running;
  }
  const part = before / total;
  const orientation: Orientation = width >= height ? "horizontal" : "vertical";
  const halves =
    orientation === "horizontal"
      ? [
          treemapLayout(sorted.slice(0, cut), width * part, height),
          treemapLayout(sorted.slice(cut), width * (1 - part), height),
        ]
      : [
          treemapLayout(sorted.slice(0, cut), width, height * part),
          treemapLayout(sorted.slice(cut), width, height * (1 - part)),
        ];
  const [first, second] = halves;
  if (!first || !second) return first ?? second ?? null;
  return {
    kind: "branch",
    value: total,
    orientation,
    children: [first, second],
  };
}

const top = (options: TreemapOptions) => ({ max: options.max ?? 0 });

/** Boxes inside boxes, each with the area of its value. Lay it out with `treemapLayout`. */
const treemap = definePrimitive({
  name: "treemap",
  options: { max: "number" },
  state: top,
  sync: top,
  api: () => ({}),
  slots: (slot) => ({
    root: slot({ role: "img" }),
    branch: slot<{ value?: number; orientation?: Orientation }>({
      props: { value: "number", orientation: "string" },
      attrs: (_, part) => ({
        "data-orientation": part.props.orientation ?? "horizontal",
        style: css({ "--treemap-value": String(part.props.value ?? 0) }),
      }),
    }),
    leaf: slot<{ value?: number }>({
      props: { value: "number" },
      attrs: (state, part) => ({
        style: css({
          "--treemap-value": String(part.props.value ?? 0),
          "--treemap-share": share(part.props.value ?? 0, state.max),
        }),
      }),
    }),
    label: slot({}),
    value: slot({}),
  }),
});

const {
  Root: Treemap,
  Branch: TreemapBranch,
  Leaf: TreemapLeaf,
  Label: TreemapLabel,
  Value: TreemapValue,
} = createParts(treemap, {
  root: "div",
  branch: "div",
  leaf: "div",
  label: "span",
  value: "b",
});

export {
  Treemap,
  TreemapBranch,
  TreemapLabel,
  treemapLayout,
  TreemapLeaf,
  type TreemapNode,
  type TreemapOptions,
  TreemapValue,
  treemap,
};
