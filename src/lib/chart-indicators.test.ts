import { describe, expect, it } from "vitest";
import { averageAt, tenCandleMovingAverage } from "./chart-indicators";

describe("10-candle moving average", () => {
  const candles = Array.from({ length: 11 }, (_, i) => ({ t: i * 360, c: i + 1 }));
  it("averages exactly ten visible candle closing prices", () => {
    const values = tenCandleMovingAverage(candles);
    expect(values.get(9 * 360)).toBe(5.5);
    expect(values.get(10 * 360)).toBe(6.5);
    expect(values.has(8 * 360)).toBe(false);
  });
  it("uses intraday candles rather than calendar days", () => {
    expect(averageAt(9 * 360, tenCandleMovingAverage(candles))).toBe(5.5);
  });
  it("continues the ten-candle average from history at the first visible candle", () => {
    const history = Array.from({ length: 9 }, (_, i) => ({ t: (i - 9) * 360, c: i + 1 }));
    const visible = [{ t: 0, c: 10 }, { t: 360, c: 11 }];
    const values = tenCandleMovingAverage(visible, history);
    expect(values.get(0)).toBe(5.5);
    expect(values.get(360)).toBe(6.5);
    expect(values.size).toBe(2);
  });
  it("uses ten chart candles even when their time buckets are not consecutive days", () => {
    const irregular = candles.map((candle, index) => ({ ...candle, t: index * 172800 }));
    expect(tenCandleMovingAverage(irregular).size).toBe(2);
  });
});