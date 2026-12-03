import { createContext, useContext } from 'react';
import { z } from 'zod';
import type { WorldNewsItem } from './news-rules';
import type { MarketMetric } from './market-rules';

export const spectatorReadSchema = z.object({
  kind: z.enum(['candles', 'book', 'info', 'reports']),
  stock: z.string().uuid(),
  bucket: z.union([z.literal(360), z.literal(600), z.literal(86400)]).default(360),
  count: z.number().int().min(1).max(39).default(39),
});
export type SpectatorStock = { id: string; name: string; symbol: string; market: string; logo_url: string | null; last_price: number; total_shares: number; delisted: boolean };
export type SpectatorCandle = { bucket: number; o: number; h: number; l: number; c: number; v: number };
export type SpectatorSnapshot = {
  stocks: SpectatorStock[];
  metrics: MarketMetric[];
  news: WorldNewsItem[];
  indices: { id: string; name: string; market_index_members: { stock_id: string }[] }[];
  treemaps: { id: string; name: string; stock_ids: string[] }[];
  chart: { stockId: string; rows: SpectatorCandle[] } | null;
};
export const SpectatorContext = createContext<SpectatorSnapshot | null>(null);
export const useSpectator = () => useContext(SpectatorContext);