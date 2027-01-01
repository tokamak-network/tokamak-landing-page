import { describe, expect, it } from "vitest";
import { fmtKrwPrice, fmtPct, fmtUsdPrice, pctChange } from "../format";

// Realistic numbers from the Upbit feed: KRW 260 now, 261 previous close.
const RATE = 0.000752; // 1 KRW in USD (example)
const usd = (krw: number) => krw * RATE;

describe("pctChange (computed from unrounded USD, equals the KRW change)", () => {
  it("price down: negative and equal to the KRW change", () => {
    const pct = pctChange(usd(260), usd(261));
    expect(pct).toBeLessThan(0);
    expect(pct).toBeCloseTo(((260 - 261) / 261) * 100, 10);
  });

  it("price up: positive and equal to the KRW change", () => {
    const pct = pctChange(usd(263), usd(261));
    expect(pct).toBeGreaterThan(0);
    expect(pct).toBeCloseTo(((263 - 261) / 261) * 100, 10);
  });

  it("unchanged price: exactly 0", () => {
    expect(pctChange(usd(261), usd(261))).toBe(0);
  });

  it("regression: rounding USD to cents first flips a -0.38% move to +", () => {
    const rounded = Math.round(usd(260) * 100) / 100; // 0.20
    expect(pctChange(rounded, usd(261))).toBeGreaterThan(0); // the old bug
    expect(pctChange(usd(260), usd(261))).toBeLessThan(0); // the fix
  });

  it("missing inputs give NaN; zero base gives 0", () => {
    expect(pctChange(NaN, 1)).toBeNaN();
    expect(pctChange(1, NaN)).toBeNaN();
    expect(pctChange(1, 0)).toBe(0);
  });
});

describe("fmtUsdPrice", () => {
  it("shows four decimals for sub-dollar prices, even round ones", () => {
    expect(fmtUsdPrice(0.1955)).toBe("$0.1955");
    expect(fmtUsdPrice(0.2)).toBe("$0.2000");
    expect(fmtUsdPrice(0.196272)).toBe("$0.1963");
    expect(fmtUsdPrice(0.00012)).toBe("$0.0001");
  });
  it("uses 2–4 decimals from $1 up", () => {
    expect(fmtUsdPrice(1.5)).toBe("$1.50");
    expect(fmtUsdPrice(1234.56789)).toBe("$1,234.5679");
  });
  it("missing value is an em dash, not NaN", () => {
    expect(fmtUsdPrice(NaN)).toBe("—");
  });
});

describe("fmtKrwPrice / fmtPct", () => {
  it("formats whole won and missing values", () => {
    expect(fmtKrwPrice(260)).toBe("₩260");
    expect(fmtKrwPrice(NaN)).toBe("—");
  });
  it("formats percents with fixed digits", () => {
    expect(fmtPct(0.3831, 2)).toBe("0.38%");
    expect(fmtPct(0, 2)).toBe("0.00%");
    expect(fmtPct(NaN, 2)).toBe("—");
  });
});
