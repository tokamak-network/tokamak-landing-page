/**
 * Price formatting / change helpers. Pure, so they can be unit-tested.
 * Rule: never round before computing — only round when formatting for display.
 */

/** "$0.1955" (always 4 decimals under $1), "$1.50" / "$12.3456" otherwise; "—" if missing. */
export function fmtUsdPrice(n: number): string {
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const opts =
    abs < 1
      ? { minimumFractionDigits: 4, maximumFractionDigits: 4 }
      : { minimumFractionDigits: 2, maximumFractionDigits: 4 };
  return `$${n.toLocaleString("en-US", opts)}`;
}

/** "₩260", whole won; "—" if missing. */
export function fmtKrwPrice(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return `₩${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Percent change of `current` vs `base`; NaN if either is missing, 0 if base is 0. */
export function pctChange(current: number, base: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(base)) return NaN;
  if (!base) return 0;
  return ((current - base) / base) * 100;
}

/** "12.30%", or "—" when missing (never "NaN%" or a fake 0%). */
export function fmtPct(n: number, digits: number): string {
  return Number.isFinite(n) ? `${n.toFixed(digits)}%` : "—";
}
