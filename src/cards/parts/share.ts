/** A value as a percentage of the whole, to two decimals: what a CSS variable carries. */
export function share(value: number, whole: number): string {
  const percent = whole > 0 ? (Math.max(0, value) / whole) * 100 : 0;
  return `${Math.round(percent * 100) / 100}%`;
}

/** 0 for nothing, then one more for each step the value reaches. */
export const level = (value: number, steps: readonly number[]) =>
  steps.reduce((reached, step) => (value >= step ? reached + 1 : reached), 0);
