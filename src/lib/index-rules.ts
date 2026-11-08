export function indexValue(prices: number[]) {
  return prices.reduce((total, price) => total + Number(price), 0);
}

export function canTradeInstrument(kind: "stock" | "index") {
  return kind === "stock";
}

export function isProcessedOrder(status: string) {
  return status === "filled" || status === "cancelled";
}
type SimpleCandle = { t: number; o: number; h: number; l: number; c: number; v: number };
export function sumCandles(series: SimpleCandle[][]): SimpleCandle[] {
  if (!series.length) return [];
  return (series[0] ?? []).map((first, i) => series.reduce((acc, list) => {
    const c = list[i] ?? { o: 0, h: 0, l: 0, c: 0, v: 0 };
    return { t: acc.t, o: acc.o + c.o, h: acc.h + c.h, l: acc.l + c.l, c: acc.c + c.c, v: acc.v + c.v };
  }, { t: first.t, o: 0, h: 0, l: 0, c: 0, v: 0 }));
}
