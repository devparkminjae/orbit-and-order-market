import { z } from "zod";

export const NEWS_LIFETIME_MS = 5 * 24 * 60 * 60 * 1000;
export const sentimentSchema = z.enum(["positive", "negative", "neutral"]);
export type NewsSentiment = z.infer<typeof sentimentSchema>;
export const newsInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(4000),
  stocks: z.array(z.string().uuid()).min(1).max(100).refine((ids) => new Set(ids).size === ids.length),
});
export const newsAnalysisSchema = z.object({ impacts: z.array(z.object({
  stock_id: z.string().uuid(), sentiment: sentimentSchema, reason: z.string().max(500),
})).min(1).max(100) });
export function newsPriceChange(publicationPrice: number, currentPrice: number) {
  return publicationPrice > 0 ? (currentPrice / publicationPrice - 1) * 100 : 0;
}
export function newsExpired(createdAt: number, now: number) { return now >= createdAt + NEWS_LIFETIME_MS; }
export function newsOrderDirection(sentiment: NewsSentiment) {
  return sentiment === "positive" ? { cancel: "sell", place: "buy" } : sentiment === "negative" ? { cancel: "buy", place: "sell" } : { cancel: null, place: null };
}
export type NewsImpact = { stock_id: string; name: string; symbol: string; sentiment: NewsSentiment; reason: string; publication_price: number; current_price: number; change_pct: number };
export type WorldNewsItem = { id: string; title: string; body: string; created_at: string; expires_at: string; impacts: NewsImpact[] };