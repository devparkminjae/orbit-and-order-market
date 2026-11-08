export function quickQuantity(side: "buy" | "sell", fraction: number, { cash, price, held }: { cash: number; price: number; held: number }) {
  const all = side === "buy" ? (price > 0 ? Math.floor(cash / price) : 0) : Math.floor(held);
  return Math.max(0, Math.floor(all * fraction));
}
export function positionProfit(lastPrice: number, avgCost: number, qty: number) {
  return (lastPrice - avgCost) * qty;
}
