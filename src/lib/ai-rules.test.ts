import { expect, it } from 'vitest';
import { validAiCount, AI_CASH_OPTIONS, AI_INITIAL_CASH, AI_DEFAULT_COUNT, AI_ORDER_QTY, aiOrderQuantity, aiQuoteStep, aiLadderPrices, AI_LADDER_LEVELS } from './ai-rules';
it('administrator may choose 10 through 100 AI traders', () => {
  expect(validAiCount(10)).toBe(true); expect(validAiCount(100)).toBe(true);
  expect(validAiCount(9)).toBe(false); expect(validAiCount(101)).toBe(false); expect(validAiCount(10.5)).toBe(false);
});
it('each AI starts with $50,000', () => { expect(AI_INITIAL_CASH).toBe(50000); });
it('requested population is 20', () => { expect(AI_DEFAULT_COUNT).toBe(20); });
it('AI orders contain 50 shares', () => { expect(AI_ORDER_QTY).toBe(50); });
it('AI buys fewer than 50 shares only when cash cannot cover a full lot', () => {
  expect(aiOrderQuantity(50000, 10, 0, 'buy')).toBe(50);
  expect(aiOrderQuantity(50000, 32300, 0, 'buy')).toBe(1);
  expect(aiOrderQuantity(100, 32300, 0, 'buy')).toBe(0);
});
it('AI sells fewer than 50 shares when that is all it has available', () => {
  expect(aiOrderQuantity(0, 10, 50, 'sell')).toBe(50);
  expect(aiOrderQuantity(0, 10, 19, 'sell')).toBe(19);
  expect(aiOrderQuantity(0, 10, 0, 'sell')).toBe(0);
});
it('AI quote steps scale with stock price', () => {
  expect(aiQuoteStep(1)).toBe(0.005); expect(aiQuoteStep(10)).toBe(0.05); expect(aiQuoteStep(100)).toBe(0.5);
});
it('AI immediately builds three buy and sell price levels', () => {
  expect(AI_LADDER_LEVELS).toBe(3);
  expect(aiLadderPrices(10, 'buy')).toEqual([9.95, 9.9, 9.85]);
  expect(aiLadderPrices(10, 'sell')).toEqual([10.05, 10.1, 10.15]);
});
it('cash recovery includes exactly $5,000 and $10,000', () => {
  expect(AI_CASH_OPTIONS).toContain(5000); expect(AI_CASH_OPTIONS).toContain(10000);
});