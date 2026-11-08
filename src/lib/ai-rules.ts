export const AI_MIN_COUNT = 10;
export const AI_MAX_COUNT = 100;
export const AI_INITIAL_CASH = 50000;
export const AI_DEFAULT_COUNT = 20;
export const AI_ORDER_QTY = 50;
export function aiOrderQuantity(cash: number, price: number, held: number, side: 'buy' | 'sell') {
  const capacity = side === 'buy' && price > 0 ? Math.floor(cash / price) : Math.floor(held);
  return Math.max(0, Math.min(AI_ORDER_QTY, capacity));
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
export function validAiCount(count: number) {
  return Number.isInteger(count) && count >= AI_MIN_COUNT && count <= AI_MAX_COUNT;
}