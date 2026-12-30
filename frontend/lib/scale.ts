/**
 * Colour by how the wait compares with its target, not by raw minutes, because each
 * stage has its own target. Cool steps recede below target. Warm steps mean past target.
 */
export const STEPS = [
  { upTo: 0.5, fill: "var(--color-calm-1)" },
  { upTo: 1, fill: "var(--color-calm-2)" },
  { upTo: 1.5, fill: "var(--color-hot-1)" },
  { upTo: 2.5, fill: "var(--color-hot-2)" },
  { upTo: Infinity, fill: "var(--color-hot-3)" },
];
export const stepFor = (wait: number, target: number) => STEPS.find((s) => wait / target <= s.upTo)!;
