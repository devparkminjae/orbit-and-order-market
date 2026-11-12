import { expect, it } from 'vitest';
import { aiInventoryBuyProbability, aiInventorySide, aiSweepAllowed } from './ai-flow-rules';

it('cash-rich liquidity traders favor buying, share-rich traders favor selling without locking either side', () => {
  expect(aiInventoryBuyProbability(900, 100)).toBe(0.75);
  expect(aiInventoryBuyProbability(100, 900)).toBe(0.25);
  expect(aiInventorySide(900, 100, 0.749)).toBe('buy');
  expect(aiInventorySide(900, 100, 0.75)).toBe('sell');
  expect(aiInventorySide(100, 900, 0.249)).toBe('buy');
  expect(aiInventorySide(100, 900, 0.25)).toBe('sell');
});
it('balanced or empty inventories use equal probabilities', () => {
  expect(aiInventoryBuyProbability(500, 500)).toBe(0.5);
  expect(aiInventoryBuyProbability(0, 0)).toBe(0.5);
});
it('AI buys cannot sweep past their explicit price cap', () => {
  expect(aiSweepAllowed('buy', 101.5, 101.5)).toBe(true);
  expect(aiSweepAllowed('buy', 101.5001, 101.5)).toBe(false);
});
it('AI sells cannot sweep below their explicit price floor', () => {
  expect(aiSweepAllowed('sell', 98.5, 98.5)).toBe(true);
  expect(aiSweepAllowed('sell', 98.4999, 98.5)).toBe(false);
});
it('uncapped player orders retain normal execution', () => {
  expect(aiSweepAllowed('buy', 1000000, null)).toBe(true);
  expect(aiSweepAllowed('sell', 0.0001, null)).toBe(true);
});