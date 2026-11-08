import { expect, it } from "vitest";
import { indexValue, canTradeInstrument, isProcessedOrder, sumCandles } from "./index-rules";

it("an index containing A and B is A plus B", () => {
  expect(indexValue([10,20])).toBe(30);
  expect(indexValue([15,20])).toBe(35);
});
it("indices cannot be traded", () => {
  expect(canTradeInstrument("index")).toBe(false);
  expect(canTradeInstrument("stock")).toBe(true);
});
it("cleanup preserves open and partially filled open orders", () => {
  expect(isProcessedOrder("open")).toBe(false);
  expect(isProcessedOrder("filled")).toBe(true);
  expect(isProcessedOrder("cancelled")).toBe(true);
});it("index candles add each component's open, high, low, close and volume", () => {
  const a = [{ t: 1, o: 10, h: 12, l: 9, c: 11, v: 5 }];
  const b = [{ t: 1, o: 20, h: 21, l: 19, c: 20, v: 7 }];
  expect(sumCandles([a, b])).toEqual([{ t: 1, o: 30, h: 33, l: 28, c: 31, v: 12 }]);
});
