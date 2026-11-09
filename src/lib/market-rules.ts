import { hierarchy, treemap, treemapSquarify } from "d3-hierarchy";

export const MARKET_WINDOW_SECONDS = 6 * 60;
export const MARKET_CHANGE_SECONDS = 24 * 60 * 60;
export type MarketSort = "value" | "volume" | "rising" | "market";
export type MarketMetric = { stock_id: string; trading_value: number; volume: number; change_pct: number };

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