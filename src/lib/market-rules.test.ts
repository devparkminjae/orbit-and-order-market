import { describe, expect, it } from "vitest";
import { MARKET_WINDOW_SECONDS, sortMarketStocks } from "./market-rules";

const stocks = [
  { id: "a", name: "A", market: "USA" },
  { id: "b", name: "B", market: "GLOBAL" },
  { id: "c", name: "C", market: "GLOBAL" },
];
const metrics = [
  { stock_id: "a", trading_value: 600, volume: 10, change_pct: -2 },
  { stock_id: "b", trading_value: 200, volume: 100, change_pct: 3 },
  { stock_id: "c", trading_value: 400, volume: 30, change_pct: 12 },
];
describe("economic market rankings", () => {
  it("uses a six-minute rolling window", () => expect(MARKET_WINDOW_SECONDS).toBe(360));
  it("ranks by traded money rather than share count", () => expect(sortMarketStocks(stocks, metrics, "value").map(s => s.id)).toEqual(["a", "c", "b"]));
  it("ranks by traded share count", () => expect(sortMarketStocks(stocks, metrics, "volume").map(s => s.id)).toEqual(["b", "c", "a"]));
  it("ranks highest percentage gain first and losses last", () => expect(sortMarketStocks(stocks, metrics, "rising").map(s => s.id)).toEqual(["c", "b", "a"]));
  it("groups stocks by listing market", () => expect(sortMarketStocks(stocks, metrics, "market").map(s => s.id)).toEqual(["b", "c", "a"]));
});