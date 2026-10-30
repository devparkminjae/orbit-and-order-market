export function indexValue(prices: number[]) {
  return prices.reduce((total, price) => total + Number(price), 0);
}

export function canTradeInstrument(kind: "stock" | "index") {
  return kind === "stock";
}

export function isProcessedOrder(status: string) {
  return status === "filled" || status === "cancelled";
}