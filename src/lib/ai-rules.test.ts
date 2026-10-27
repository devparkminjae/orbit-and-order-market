import { expect, it } from 'vitest';
import { validAiCount, AI_CASH_OPTIONS } from './ai-rules';
it('administrator may choose 10 through 100 AI traders', () => {
  expect(validAiCount(10)).toBe(true); expect(validAiCount(100)).toBe(true);
  expect(validAiCount(9)).toBe(false); expect(validAiCount(101)).toBe(false); expect(validAiCount(10.5)).toBe(false);
});
it('cash recovery includes exactly $5,000 and $10,000', () => {
  expect(AI_CASH_OPTIONS).toContain(5000); expect(AI_CASH_OPTIONS).toContain(10000);
});