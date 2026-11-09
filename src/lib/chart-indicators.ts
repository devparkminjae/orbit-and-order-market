export type CandleClose = { t: number; c: number };

// Preceding candles warm up the exact ten-candle average without extending the visible range.
export function tenCandleMovingAverage(candles: CandleClose[], history: CandleClose[] = []): Map<number, number> {
  const visibleTimes = new Set(candles.map((candle) => candle.t));
  const sorted = [...new Map([...history, ...candles].map((candle) => [candle.t, candle])).values()].sort((a, b) => a.t - b.t);
  const values = new Map<number, number>();
  for (let i = 9; i < sorted.length; i++) {
    const current = sorted[i];
    if (!current || !visibleTimes.has(current.t)) continue;
    const window = sorted.slice(i - 9, i + 1);
    values.set(current.t, window.reduce((sum, candle) => sum + candle.c, 0) / 10);
  }
  return values;
}

export function averageAt(time: number, values: Map<number, number>): number | undefined {
  return values.get(time);
}