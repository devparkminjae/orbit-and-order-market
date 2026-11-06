export const AI_MIN_COUNT = 10;
export const AI_MAX_COUNT = 100;
export const AI_INITIAL_CASH = 50000;
export const AI_DEFAULT_COUNT = 20;
export const AI_ORDER_QTY = 50;
export function aiQuoteStep(price: number) {
  return Math.max(0.0001, Math.round(price * 0.005 * 10000) / 10000);
}
export function aiTradeBias(price: number, previous: number, reference: number, signal: string = "neutral") {
  if (signal === "positive") return "buy";
  if (signal === "negative") return "sell";
  if (price > previous) return "sell";
  if (price < previous) return "buy";
  if (price > reference * 1.005) return "sell";
  if (price < reference * 0.995) return "buy";
  return "both";
}
export const AI_CASH_OPTIONS = [AI_INITIAL_CASH, 5000, 10000] as const;
export function validAiCount(count: number) {
  return Number.isInteger(count) && count >= AI_MIN_COUNT && count <= AI_MAX_COUNT;
}