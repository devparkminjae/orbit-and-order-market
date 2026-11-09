import { expect, it } from 'vitest';
import { validAiCount, AI_CASH_OPTIONS, AI_INITIAL_CASH, AI_DEFAULT_COUNT, AI_MIN_ORDER_QTY, AI_MAX_ORDER_QTY, aiOrderQuantity, aiQuoteStep, aiLadderPrices, AI_LADDER_LEVELS, aiProvidesLiquidity, aiLiquidityAction, aiReversionSide, aiReversionProbability, aiReversionTarget, aiHourlyAnchor } from './ai-rules';
it('administrator may choose 10 through 100 AI traders', () => {
  expect(validAiCount(10)).toBe(true); expect(validAiCount(100)).toBe(true);
  expect(validAiCount(9)).toBe(false); expect(validAiCount(101)).toBe(false); expect(validAiCount(10.5)).toBe(false);
});
it('each AI starts and resets with $200,000', () => { expect(AI_INITIAL_CASH).toBe(200000); });
it('requested population is 20', () => { expect(AI_DEFAULT_COUNT).toBe(20); });
it('AI orders range from 10 through 300 shares', () => {
  expect(AI_MIN_ORDER_QTY).toBe(10); expect(AI_MAX_ORDER_QTY).toBe(300);
  expect(aiOrderQuantity(200000, 10, 0, 'buy', 10)).toBe(10);
  expect(aiOrderQuantity(200000, 10, 0, 'buy', 200)).toBe(200);
  expect(aiOrderQuantity(200000, 10, 0, 'buy', 300)).toBe(300);
});
it('AI never buys more than 300 shares in one order', () => {
  expect(aiOrderQuantity(200000, 10, 0, 'buy', 500)).toBe(300);
});
it('AI skips a buy when fewer than 10 shares are affordable', () => {
  expect(aiOrderQuantity(90, 10, 0, 'buy', 500)).toBe(0);
  expect(aiOrderQuantity(100, 10, 0, 'buy', 500)).toBe(10);
});
it('AI skips a sale when fewer than 10 shares are available', () => {
  expect(aiOrderQuantity(0, 10, 9, 'sell', 500)).toBe(0);
  expect(aiOrderQuantity(0, 10, 19, 'sell', 500)).toBe(19);
});
it('AI quote steps scale with stock price', () => {
  expect(aiQuoteStep(1)).toBe(0.005); expect(aiQuoteStep(10)).toBe(0.05); expect(aiQuoteStep(100)).toBe(0.5);
});
it('AI immediately builds three buy and sell price levels', () => {
  expect(AI_LADDER_LEVELS).toBe(3);
  expect(aiLadderPrices(10, 'buy')).toEqual([9.95, 9.9, 9.85]);
  expect(aiLadderPrices(10, 'sell')).toEqual([10.05, 10.1, 10.15]);
});
it('every stock has a dedicated pair of liquidity AIs', () => {
  expect(aiProvidesLiquidity(1, 1, 8)).toBe(true); expect(aiProvidesLiquidity(2, 1, 8)).toBe(true);
  expect(aiProvidesLiquidity(3, 1, 8)).toBe(false); expect(aiProvidesLiquidity(3, 2, 8)).toBe(true);
  expect(aiProvidesLiquidity(15, 8, 8)).toBe(true); expect(aiProvidesLiquidity(16, 8, 8)).toBe(true);
  expect(aiProvidesLiquidity(17, 1, 8)).toBe(true);
});
it('liquidity AIs sell rallies and buy declines against the recent average', () => {
  expect(aiLiquidityAction(11, 10, 1)).toBe('sell');
  expect(aiLiquidityAction(9, 10, 1)).toBe('buy');
});
it('paired liquidity AIs take opposite sides near the average', () => {
  expect(aiLiquidityAction(10, 10, 1)).toBe('buy');
  expect(aiLiquidityAction(10, 10, 2)).toBe('sell');
});
it('cash recovery includes exactly $5,000 and $10,000', () => {
  expect(AI_CASH_OPTIONS).toContain(5000); expect(AI_CASH_OPTIONS).toContain(10000);
});it('AI stops chasing rallies: above the 3-hour average they only sell', () => {
  expect(aiReversionSide(3.28, 2.9)).toBe('sell');
  expect(aiReversionSide(2.5, 2.9)).toBe('buy');
  expect(aiReversionSide(2.9, 2.9)).toBe(null);
});
it('the further the price strays, the stronger the AI pushes back', () => {
  expect(aiReversionProbability(10.1, 10)).toBeCloseTo(0.3);
  expect(aiReversionProbability(10.5, 10)).toBeCloseTo(0.7);
  expect(aiReversionProbability(13, 10)).toBe(0.9);
});
it('news shifts the AI fair price by 5%', () => {
  expect(aiReversionTarget(10, 'positive')).toBeCloseTo(10.5);
  expect(aiReversionTarget(10, 'negative')).toBeCloseTo(9.5);
  expect(aiReversionTarget(10, null)).toBe(10);
});
it('bad news never drags the AI fair price more than 5% below the publication price', () => {
  expect(aiReversionTarget(87.32, 'negative', 84.31)).toBeCloseTo(82.95);
  expect(aiReversionTarget(82, 'negative', 84.31)).toBeCloseTo(80.09);
  expect(aiReversionTarget(64, 'negative', 84.31)).toBe(64);
});
it('old good news does not pull a stock that already rallied back down', () => {
  expect(aiReversionTarget(4.46, 'positive', 1.98)).toBe(4.46);
  expect(aiReversionTarget(100, 'positive', 100)).toBeCloseTo(105);
});
it('AI fair price uses many hourly candles, not one', () => {
  expect(aiHourlyAnchor([90, 88, 85, 80, 70, 64])).toBe(82.5);
  expect(aiHourlyAnchor([90, 64])).toBe(null);
});
