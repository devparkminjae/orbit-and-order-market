import { expect, it } from 'vitest';
import { validAiCount, AI_CASH_OPTIONS, AI_INITIAL_CASH, AI_DEFAULT_COUNT, AI_ORDER_QTY, aiQuoteStep, aiTradeBias } from './ai-rules';
it('administrator may choose 10 through 100 AI traders', () => {
  expect(validAiCount(10)).toBe(true); expect(validAiCount(100)).toBe(true);
  expect(validAiCount(9)).toBe(false); expect(validAiCount(101)).toBe(false); expect(validAiCount(10.5)).toBe(false);
});
it('each AI starts with $50,000', () => { expect(AI_INITIAL_CASH).toBe(50000); });
it('requested population is 20', () => { expect(AI_DEFAULT_COUNT).toBe(20); });
it('AI orders contain 50 shares', () => { expect(AI_ORDER_QTY).toBe(50); });
it('AI quote steps scale with stock price', () => {
  expect(aiQuoteStep(1)).toBe(0.005); expect(aiQuoteStep(10)).toBe(0.05); expect(aiQuoteStep(100)).toBe(0.5);
});
it('AI prefers selling after a price rise', () => { expect(aiTradeBias(10.05, 10, 10)).toBe('sell'); });
it('AI prefers buying after a price fall', () => { expect(aiTradeBias(9.95, 10, 10)).toBe('buy'); });
it('active news retains its directional priority', () => {
  expect(aiTradeBias(10.05, 10, 10, 'positive')).toBe('buy');
  expect(aiTradeBias(9.95, 10, 10, 'negative')).toBe('sell');
});
it('cash recovery includes exactly $5,000 and $10,000', () => {
  expect(AI_CASH_OPTIONS).toContain(5000); expect(AI_CASH_OPTIONS).toContain(10000);
});