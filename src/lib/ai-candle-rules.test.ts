import { expect, it } from 'vitest';
import { AI_CANDLE_SECONDS, aiCandleReversal, aiNextCandleSide, aiCandleFlowSide } from './ai-candle-rules';

it('allows both execution directions inside a candle even with a fixed reversal bias', () => {
  for (const bias of ['buy', 'sell', null] as const) {
    const sides = Array.from({ length: 100 }, (_, i) => aiCandleFlowSide(bias, i / 100));
    expect(sides.filter(side => side === 'buy')).toHaveLength(bias === 'buy' ? 60 : bias === 'sell' ? 40 : 50);
    expect(sides).toContain('buy');
    expect(sides).toContain('sell');
  }
});

it('uses six-minute candles', () => { expect(AI_CANDLE_SECONDS).toBe(360); });
it('three or more falling completed bodies favor buying with exactly 80% probability', () => {
  const candles = Array.from({ length: 4 }, () => ({ o: 100, c: 99 }));
  expect(aiCandleReversal(candles)).toBe('buy');
  expect(Array.from({ length: 100 }, (_, i) => aiNextCandleSide(candles, i / 100)).filter(s => s === 'buy')).toHaveLength(80);
  expect(aiNextCandleSide(candles, 0.8)).toBe('sell');
});
it('three or more rising completed bodies favor selling with exactly 80% probability', () => {
  const candles = Array.from({ length: 3 }, () => ({ o: 100, c: 101 }));
  expect(aiCandleReversal(candles)).toBe('sell');
  expect(Array.from({ length: 100 }, (_, i) => aiNextCandleSide(candles, i / 100)).filter(s => s === 'sell')).toHaveLength(80);
});
it('a completed +50% body favors selling with 80% probability', () => {
  expect(aiCandleReversal([{ o: 100, c: 150 }])).toBe('sell');
  expect(aiNextCandleSide([{ o: 100, c: 150 }], 0.799)).toBe('sell');
  expect(aiNextCandleSide([{ o: 100, c: 150 }], 0.8)).toBe('buy');
  expect(aiCandleReversal([{ o: 100, c: 149.99 }])).toBe(null);
});
it('a completed -30% body favors buying with 80% probability', () => {
  expect(aiCandleReversal([{ o: 100, c: 70 }])).toBe('buy');
  expect(aiNextCandleSide([{ o: 100, c: 70 }], 0.799)).toBe('buy');
  expect(aiNextCandleSide([{ o: 100, c: 70 }], 0.8)).toBe('sell');
  expect(aiCandleReversal([{ o: 100, c: 70.01 }])).toBe(null);
});
it('two candles, mixed candles and flat missing buckets do not trigger a streak', () => {
  expect(aiCandleReversal([{ o: 100, c: 99 }, { o: 99, c: 98 }])).toBe(null);
  expect(aiCandleReversal([{ o: 100, c: 99 }, { o: 99, c: 99 }, { o: 99, c: 98 }])).toBe(null);
  expect(aiCandleReversal([{ o: 100, c: 99 }, { o: 99, c: 100 }, { o: 100, c: 99 }])).toBe(null);
});