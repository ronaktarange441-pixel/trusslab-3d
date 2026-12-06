/** Shared numeric formatting helpers (fixed decimals → stable `tabular-nums` readouts). */

/** Fixed-decimal string, always including the sign for signed engineering values. */
export function fmtSigned(v: number, d = 2): string {
  const s = Math.abs(v).toFixed(d);
  return v < 0 ? `-${s}` : `+${s}`;
}

/** Fixed-decimal string without forcing a sign. */
export function fmt(v: number, d = 2): string {
  return v.toFixed(d);
}

/** Short label for a member connecting node i to node j. */
export function memberTag(i: number, j: number): string {
  return `[${i}–${j}]`;
}
