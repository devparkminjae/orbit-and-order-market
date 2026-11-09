export const AI_MIN_COUNT = 10;
export const AI_MAX_COUNT = 100;
export const AI_INITIAL_CASH = 200000;
export const AI_DEFAULT_COUNT = 20;
export const AI_MIN_ORDER_QTY = 10;
export const AI_MAX_ORDER_QTY = 300;
export function aiOrderQuantity(cash: number, price: number, held: number, side: 'buy' | 'sell', requested: number) {
  const capacity = side === 'buy' && price > 0 ? Math.floor(cash / price) : Math.floor(held);
  const boundedRequest = Math.min(AI_MAX_ORDER_QTY, Math.max(AI_MIN_ORDER_QTY, Math.floor(requested)));
  const quantity = Math.min(boundedRequest, capacity);
  return quantity >= AI_MIN_ORDER_QTY ? quantity : 0;
}
export function aiQuoteStep(price: number) {
  return Math.max(0.0001, Math.round(price * 0.005 * 10000) / 10000);
}
export const AI_LADDER_LEVELS = 3;
export function aiLadderPrices(price: number, side: 'buy' | 'sell') {
  const step = aiQuoteStep(price);
  return Array.from({ length: AI_LADDER_LEVELS }, (_, index) => {
    const direction = side === 'buy' ? -1 : 1;
    return Math.max(0.0001, Math.round((price + direction * step * (index + 1)) * 10000) / 10000);
  });
}
export const AI_CASH_OPTIONS = [AI_INITIAL_CASH, 5000, 10000] as const;
export function aiProvidesLiquidity(botRank: number, stockRank: number, stockCount: number) {
  if (botRank < 1 || stockRank < 1 || stockCount < 1) return false;
  return (Math.floor((botRank - 1) / 2) % stockCount) + 1 === stockRank;
}
export function aiLiquidityAction(price: number, reference: number | null, botRank: number): 'buy' | 'sell' {
  if (reference !== null && reference > 0 && price > reference * 1.005) return 'sell';
  if (reference !== null && reference > 0 && price < reference * 0.995) return 'buy';
  return botRank % 2 === 0 ? 'sell' : 'buy';
}
export function validAiCount(count: number) {
  return Number.isInteger(count) && count >= AI_MIN_COUNT && count <= AI_MAX_COUNT;
}export function aiHourlyAnchor(hourlyCloses: number[]) {
  // Fair price = median of the last 24 hourly candle closes (needs 3+ candles), so one candle's move never resets it.
  const closes = hourlyCloses.filter((p) => p > 0).sort((a, b) => a - b);
  if (closes.length < 3) return null;
  const mid = Math.floor(closes.length / 2);
  return closes.length % 2 ? closes[mid]! : (closes[mid - 1]! + closes[mid]!) / 2;
}
export function aiReversionTarget(anchor: number | null, signal: 'positive' | 'negative' | 'neutral' | null, publicationPrice: number | null = null) {
  if (anchor === null || anchor <= 0) return null;
  // News shifts the fair price at most 5% past its publication price, so it never compounds day after day.
  if (signal === 'positive' && publicationPrice !== null && publicationPrice > 0) return Math.min(anchor * 1.05, Math.max(publicationPrice * 1.05, anchor));
  if (signal === 'negative' && publicationPrice !== null && publicationPrice > 0) return Math.max(anchor * 0.95, Math.min(publicationPrice * 0.95, anchor));
  return signal === 'positive' ? anchor * 1.05 : signal === 'negative' ? anchor * 0.95 : anchor;
}
export function aiReversionSide(price: number, target: number | null): 'buy' | 'sell' | null {
  if (target === null || target <= 0) return null;
  if (price > target * 1.005) return 'sell';
  if (price < target * 0.995) return 'buy';
  return null;
}
export function aiReversionProbability(price: number, target: number | null) {
  if (aiReversionSide(price, target) === null || target === null) return 0;
  return Math.min(0.9, 0.2 + Math.abs(price / target - 1) * 10);
}
