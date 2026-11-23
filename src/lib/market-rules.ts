import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";

export const MARKET_WINDOW_SECONDS = 6 * 60;
export const MARKET_CHANGE_SECONDS = 24 * 60 * 60;
export type MarketSort = "value" | "volume" | "rising" | "market";
export type MarketMetric = { stock_id: string; trading_value: number; volume: number; change_pct: number };

/** Markets a player can pick when listing a stock. */
export const LISTING_MARKETS = ["GLOBAL", "USA", "KOR", "JPN"] as const;
export type ListingMarket = (typeof LISTING_MARKETS)[number];
export const MARKET_NAME_KEYS = { GLOBAL: "marketGlobal", USA: "marketUsa", KOR: "marketKorea", JPN: "marketJapan" } as const satisfies Record<ListingMarket, string>;
const MARKET_LABELS: Record<ListingMarket, string> = { GLOBAL: "Global Major", USA: "USA Major", KOR: "Korea Major", JPN: "Japan Major" };

export function isListingMarket(value: unknown): value is ListingMarket {
  return typeof value === "string" && (LISTING_MARKETS as readonly string[]).includes(value);
}

/** English market name for stock headers; unknown historic values are shown as stored. */
export function marketLabel(market: string) {
  return isListingMarket(market) ? MARKET_LABELS[market] : market;
}

/** Market suggested from the server-detected country; players can still override it. */
export function defaultListingMarket(country: string | null | undefined): ListingMarket {
  if (country === "US") return "USA";
  if (country === "KR") return "KOR";
  if (country === "JP") return "JPN";
  return "GLOBAL";
}

export function sortMarketStocks<T extends { id: string; name: string; market: string }>(stocks: T[], metrics: MarketMetric[], sort: MarketSort): T[] {
  const byId = new Map(metrics.map((row) => [row.stock_id, row]));
  return [...stocks].sort((a, b) => {
    if (sort === "market") return a.market.localeCompare(b.market) || a.name.localeCompare(b.name);
    const key = sort === "value" ? "trading_value" : sort === "volume" ? "volume" : "change_pct";
    return (byId.get(b.id)?.[key] ?? 0) - (byId.get(a.id)?.[key] ?? 0) || a.name.localeCompare(b.name);
  });
}

export type MarketShareStock = { id: string; name: string; total_shares: number; last_price: number };
export function marketShares<T extends MarketShareStock>(stocks: T[]) {
  const values = stocks.map(stock => ({ stock, value: Math.max(0, Number(stock.total_shares) * Number(stock.last_price)) })).filter(row => Number.isFinite(row.value) && row.value > 0);
  const total = values.reduce((sum, row) => sum + row.value, 0);
  return values.map(row => ({ ...row, share: total > 0 ? row.value / total * 100 : 0 }));
}

export function marketTiles<T extends MarketShareStock>(stocks: T[], width: number, height: number) {
  const shares = marketShares(stocks);
  if (!shares.length || width <= 0 || height <= 0) return [];
  type Node = { value: number; index: number; children?: Node[] };
  const root = hierarchy<Node>({ value: 0, index: -1, children: shares.map((row, index) => ({ value: row.value, index })) }).sum(node => node.value).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return treemap<Node>().tile(treemapSquarify).size([width, height]).round(false)(root).leaves().flatMap(node => {
    const row = shares[node.data.index];
    return row ? [{ ...row, x: node.x0, y: node.y0, width: node.x1 - node.x0, height: node.y1 - node.y0 }] : [];
  });
}