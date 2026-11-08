export type CandleClose = { t: number; c: number };

// Average the latest ten candles in the currently selected chart range.
export function tenCandleMovingAverage(candles: CandleClose[]): Map<number, number> {
  const sorted = [...candles].sort((a, b) => a.t - b.t);
  const values = new Map<number, number>();
  for (let i = 9; i < sorted.length; i++) {
    const current = sorted[i];
    if (!current) continue;
    const window = sorted.slice(i - 9, i + 1);
    values.set(current.t, window.reduce((sum, candle) => sum + candle.c, 0) / 10);
  }
  return values;
}

export function averageAt(time: number, values: Map<number, number>): number | undefined {
  return values.get(time);
}