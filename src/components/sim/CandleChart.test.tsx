import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { buildCandles, CandleChart } from "./CandleChart";

describe("CandleChart", () => {
  it("renders a visible chart surface for a flat market", () => {
    const candles = buildCandles([], 360, 30, 100);

    render(<CandleChart candles={candles} format={(value) => String(value)} />);

    const chart = screen.getByRole("img", { name: "차트" });
    expect(chart).toHaveClass("min-h-[340px]");
    expect(chart.querySelectorAll("g rect")).toHaveLength(30);
  });

  it("keeps malformed market rows from producing invalid SVG coordinates", () => {
    const bucket = 360;
    const now = Math.floor(Date.now() / 1000 / bucket) * bucket;
    const candles = buildCandles(
      [{ bucket: now, o: Number.NaN, h: Number.NaN, l: Number.NaN, c: Number.NaN, v: -10 }],
      bucket,
      1,
      25,
    );

    expect(candles).toEqual([{ t: now, o: 25, h: 25, l: 25, c: 25, v: 0 }]);
  });
});
