import { expect, it } from 'vitest';
import { aiControlSide, aiControlPriceAllowed, aiFillAllowed, validAiReference } from './ai-stock-control-rules';

it('up keeps buy intent until separate stop clears it', () => {
  expect(aiControlSide(1000, null, 'buy')).toBe('buy');
  expect(aiControlSide(1500, null, 'buy')).toBe('buy');
  expect(aiControlSide(1500, null, null)).toBe(null);
});
it('down keeps sell intent until separate stop clears it', () => {
  expect(aiControlSide(1000, null, 'sell')).toBe('sell');
  expect(aiControlSide(700, null, 'sell')).toBe('sell');
  expect(aiControlSide(700, null, null)).toBe(null);
});
it('1000 reference permits 500 through 2000 inclusive', () => {
  expect(aiControlPriceAllowed(500, 1000)).toBe(true);
  expect(aiControlPriceAllowed(2000, 1000)).toBe(true);
  expect(aiControlPriceAllowed(499.9999, 1000)).toBe(false);
  expect(aiControlPriceAllowed(2000.0001, 1000)).toBe(false);
});
it('at +100% sell overrides up intent', () => {
  expect(aiControlSide(2000, 1000, 'buy')).toBe('sell');
});
it('at -50% buy overrides down intent', () => {
  expect(aiControlSide(500, 1000, 'sell')).toBe('buy');
});
it('band remains after stopping manual direction', () => {
  expect(aiControlSide(2000, 1000, null)).toBe('sell');
  expect(aiControlSide(500, 1000, null)).toBe('buy');
  expect(aiControlSide(1000, 1000, null)).toBe(null);
});
it('only fills involving AI are restricted, on either matching side', () => {
  expect(aiFillAllowed(2500, 1000, false, false)).toBe(true);
  expect(aiFillAllowed(2500, 1000, true, false)).toBe(false);
  expect(aiFillAllowed(2500, 1000, false, true)).toBe(false);
  expect(aiFillAllowed(2500, 1000, true, true)).toBe(false);
});
it('cleared reference removes limits and invalid numbers cannot be saved', () => {
  expect(aiControlPriceAllowed(3000, null)).toBe(true);
  expect(validAiReference(1000)).toBe(true);
  expect(validAiReference(0)).toBe(false);
  expect(validAiReference(Infinity)).toBe(false);
  expect(validAiReference(NaN)).toBe(false);
});