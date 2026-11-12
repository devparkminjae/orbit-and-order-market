// Liquidity traders recycle inventory instead of permanently buying or selling.
export function aiInventoryBuyProbability(cash: number, shareValue: number) {
  const total = Math.max(0, cash) + Math.max(0, shareValue);
  return total > 0 ? Math.max(0.25, Math.min(0.75, Math.max(0, cash) / total)) : 0.5;
}

export function aiInventorySide(cash: number, shareValue: number, draw: number) {
  return draw < aiInventoryBuyProbability(cash, shareValue) ? 'buy' : 'sell';
}

export function aiSweepAllowed(side: 'buy' | 'sell', fillPrice: number, limit: number | null) {
  return limit === null || (side === 'buy' ? fillPrice <= limit : fillPrice >= limit);
}