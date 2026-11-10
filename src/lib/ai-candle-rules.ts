export const AI_CANDLE_SECONDS = 360;
export const AI_CANDLE_REVERSAL_PROBABILITY = 0.8;
export type CompletedAiCandle = { o: number; c: number };

// A cached candle bias is not an exclusive execution direction.
export function aiCandleFlowSide(bias: 'buy' | 'sell' | null, draw: number): 'buy' | 'sell' {
  const buyProbability = bias === 'buy' ? 0.6 : bias === 'sell' ? 0.4 : 0.5;
  return draw < buyProbability ? 'buy' : 'sell';
}

// Input is chronological, completed candles only. Missing buckets are flat candles.
export function aiCandleReversal(candles: CompletedAiCandle[]): 'buy' | 'sell' | null {
  const last = candles.at(-1);
  if (!last || last.o <= 0) return null;
  if (last.c >= last.o * 1.5) return 'sell';
  if (last.c <= last.o * 0.7) return 'buy';
  const recent = candles.slice(-3);
  if (recent.length < 3) return null;
  if (recent.every(c => c.o > 0 && c.c < c.o)) return 'buy';
  if (recent.every(c => c.o > 0 && c.c > c.o)) return 'sell';
  return null;
}

export function aiNextCandleSide(candles: CompletedAiCandle[], draw: number): 'buy' | 'sell' | null {
  const reversal = aiCandleReversal(candles);
  if (!reversal) return null;
  return draw < AI_CANDLE_REVERSAL_PROBABILITY ? reversal : reversal === 'buy' ? 'sell' : 'buy';
}