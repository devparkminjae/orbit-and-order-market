import { describe, expect, it } from "vitest";
import { newsExpired, newsOrderDirection, newsPriceChange, NEWS_LIFETIME_MS } from "./news-rules";
describe("world news rules", () => {
  it("expires at exactly five days", () => {
    expect(NEWS_LIFETIME_MS).toBe(432000000);
    expect(newsExpired(0, 431999999)).toBe(false);
    expect(newsExpired(0, 432000000)).toBe(true);
  });
  it("reports total change from publication price", () => {
    expect(newsPriceChange(100, 120)).toBeCloseTo(20);
    expect(newsPriceChange(100, 80)).toBeCloseTo(-20);
  });
  it("good news cancels sells and encourages buys", () => { expect(newsOrderDirection("positive")).toEqual({ cancel: "sell", place: "buy" }); });
  it("bad news cancels buys and encourages sells", () => { expect(newsOrderDirection("negative")).toEqual({ cancel: "buy", place: "sell" }); });
});