import { expect, it } from "vitest";
import { indexValue, canTradeInstrument, isProcessedOrder } from "./index-rules";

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
});