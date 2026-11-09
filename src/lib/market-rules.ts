export const MARKET_WINDOW_SECONDS = 6 * 60;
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