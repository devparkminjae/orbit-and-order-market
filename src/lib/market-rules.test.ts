import { describe, expect, it } from "vitest";
import { LISTING_MARKETS, MARKET_WINDOW_SECONDS, MARKET_CHANGE_SECONDS, defaultListingMarket, isListingMarket, marketLabel, sortMarketStocks, marketShares, marketTiles } from "./market-rules";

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
  it("offers exactly the four markets the database accepts", () => expect(LISTING_MARKETS).toEqual(["GLOBAL", "USA", "KOR", "JPN"]));
  it("rejects markets outside the four", () => {
    expect(isListingMarket("KOR")).toBe(true);
    expect(isListingMarket("MARS")).toBe(false);
    expect(isListingMarket(null)).toBe(false);
    expect(isListingMarket(undefined)).toBe(false);
  });
  it("suggests the market of the detected country", () => {
    expect(defaultListingMarket("US")).toBe("USA");
    expect(defaultListingMarket("KR")).toBe("KOR");
    expect(defaultListingMarket("JP")).toBe("JPN");
  });
  it("suggests Global when the country is unknown or elsewhere", () => {
    expect(defaultListingMarket(null)).toBe("GLOBAL");
    expect(defaultListingMarket(undefined)).toBe("GLOBAL");
    expect(defaultListingMarket("DE")).toBe("GLOBAL");
  });
  it("names the four markets and shows unknown stored values as they are", () => {
    expect(marketLabel("KOR")).toBe("Korea Major");
    expect(marketLabel("GLOBAL")).toBe("Global Major");
    expect(marketLabel("DE")).toBe("DE");
  });
});