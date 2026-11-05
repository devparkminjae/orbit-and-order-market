import { describe, expect, it } from "vitest";
import { averageAt, DAY_SECONDS, tenDayMovingAverage } from "./chart-indicators";

describe("10-day daily-close average", () => {
  const days = Array.from({ length: 11 }, (_, i) => ({ t: i * DAY_SECONDS, c: i + 1 }));
  it("averages exactly ten daily closing prices", () => {
    const values = tenDayMovingAverage(days);
    expect(values.get(9 * DAY_SECONDS)).toBe(5.5);
    expect(values.get(10 * DAY_SECONDS)).toBe(6.5);
    expect(values.has(8 * DAY_SECONDS)).toBe(false);
  });
  it("uses daily averages rather than ten intraday candles", () => {
    expect(averageAt(9 * DAY_SECONDS + 360, tenDayMovingAverage(days))).toBe(5.5);
  });
  it("does not invent an average when a day is missing", () => {
    expect(tenDayMovingAverage(days.filter((day) => day.t !== 5 * DAY_SECONDS)).size).toBe(0);
  });
});