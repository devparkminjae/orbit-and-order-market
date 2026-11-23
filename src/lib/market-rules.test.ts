import { describe, expect, it } from "vitest";
import { LISTING_MARKETS, MARKET_WINDOW_SECONDS, MARKET_CHANGE_SECONDS, defaultListingMarket, isListingMarket, marketLabel, sortMarketStocks, marketShares, marketTiles } from "./market-rules";
import { COUNTRY_CODES, regionName } from "./countries";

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
  it("uses one day for price changes", () => expect(MARKET_CHANGE_SECONDS).toBe(86400));
  it("ranks by traded money rather than share count", () => expect(sortMarketStocks(stocks, metrics, "value").map(s => s.id)).toEqual(["a", "c", "b"]));
  it("ranks by traded share count", () => expect(sortMarketStocks(stocks, metrics, "volume").map(s => s.id)).toEqual(["b", "c", "a"]));
  it("ranks highest percentage gain first and losses last", () => expect(sortMarketStocks(stocks, metrics, "rising").map(s => s.id)).toEqual(["c", "b", "a"]));
  it("groups stocks by listing market", () => expect(sortMarketStocks(stocks, metrics, "market").map(s => s.id)).toEqual(["b", "c", "a"]));
});

describe("market-cap share treemap", () => {
  const chosen = [{ id: "a", name: "A", total_shares: 100000, last_price: 2 }, { id: "b", name: "B", total_shares: 100000, last_price: 6 }];
  it("weights issued shares times current price, not share count alone", () => expect(marketShares(chosen).map(row => row.share)).toEqual([25, 75]));
  it("recalculates percentages using only selected stocks", () => expect(marketShares([chosen[0] as typeof chosen[number]])[0]?.share).toBe(100));
  it("increases a stock's share when its price rises", () => expect(marketShares([{ ...chosen[0], id: "a", name: "A", total_shares: 100000, last_price: 6 }, chosen[1] as typeof chosen[number]])[0]?.share).toBe(50));
  it("makes tile area proportional to percentage share", () => {
    const tiles = marketTiles(chosen, 1000, 600);
    for (const tile of tiles) expect(tile.width * tile.height / 600000 * 100).toBeCloseTo(tile.share, 8);
  });
  it("handles an empty selection and zero capitalization", () => {
    expect(marketTiles([], 1000, 600)).toEqual([]);
    expect(marketShares([{ id: "zero", name: "Zero", total_shares: 0, last_price: 2 }])).toEqual([]);
  });
});

describe("listing market choice", () => {
  it("offers Global plus every country code", () => {
    expect(LISTING_MARKETS[0]).toBe("GLOBAL");
    expect(LISTING_MARKETS.length).toBe(COUNTRY_CODES.length + 1);
    expect(LISTING_MARKETS).toContain("KR");
    expect(LISTING_MARKETS).toContain("DE");
  });
  it("accepts Global and two-letter country codes only", () => {
    expect(isListingMarket("GLOBAL")).toBe(true);
    expect(isListingMarket("KR")).toBe(true);
    expect(isListingMarket("DE")).toBe(true);
    expect(isListingMarket("KOR")).toBe(false);
    expect(isListingMarket("MARS")).toBe(false);
    expect(isListingMarket("XX")).toBe(false);
    expect(isListingMarket(null)).toBe(false);
    expect(isListingMarket(undefined)).toBe(false);
  });
  it("suggests the detected country's own market", () => {
    expect(defaultListingMarket("US")).toBe("US");
    expect(defaultListingMarket("KR")).toBe("KR");
    expect(defaultListingMarket("DE")).toBe("DE");
  });
  it("suggests Global when the country is unknown", () => {
    expect(defaultListingMarket(null)).toBe("GLOBAL");
    expect(defaultListingMarket(undefined)).toBe("GLOBAL");
    expect(defaultListingMarket("XX")).toBe("GLOBAL");
    expect(defaultListingMarket("KOR")).toBe("GLOBAL");
  });
  it("names markets for headers and shows unknown stored values as they are", () => {
    expect(marketLabel("GLOBAL")).toBe("Global Major");
    expect(marketLabel("KR")).toBe("South Korea Major");
    expect(marketLabel("KOR")).toBe("Korea Major");
    expect(marketLabel("XX")).toBe("XX");
  });
});