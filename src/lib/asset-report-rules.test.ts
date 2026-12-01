import { describe, expect, it } from "vitest";
import { assetChangePct, recentQuarters, validAssets } from "./asset-report-rules";

describe("company asset reports", () => {
  it("reports the change against the previous quarter as a percentage", () => {
    expect(assetChangePct(100, 150)).toBe(50);
    expect(assetChangePct(200, 150)).toBe(-25);
    expect(assetChangePct(100, 100)).toBe(0);
  });
  it("has no comparison for the first quarter", () => {
    expect(assetChangePct(null, 150)).toBeNull();
    expect(assetChangePct(0, 150)).toBeNull();
  });
  it("graphs only the most recent eight quarters, oldest first", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ quarter: 10 - i, assets: i }));
    expect(recentQuarters(rows).map((r) => r.quarter)).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
  });
  it("rejects negative or non-numeric assets", () => {
    expect(validAssets(-1)).toBe(false);
    expect(validAssets(Number.NaN)).toBe(false);
    expect(validAssets(0)).toBe(true);
  });
});
