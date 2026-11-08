import { expect, it } from "vitest";
import { quickQuantity, positionProfit } from "./order-rules";
it("All buys as many whole shares as cash allows", () => {
  expect(quickQuantity("buy", 1, { cash: 5000, price: 3, held: 0 })).toBe(1666);
});
it("50% buys half of the affordable shares", () => {
  expect(quickQuantity("buy", 0.5, { cash: 5000, price: 3, held: 0 })).toBe(833);
});
it("All and 50% sell from held shares", () => {
  expect(quickQuantity("sell", 1, { cash: 0, price: 3, held: 101 })).toBe(101);
  expect(quickQuantity("sell", 0.5, { cash: 0, price: 3, held: 101 })).toBe(50);
});
it("profit amount is price change times shares held", () => {
  expect(positionProfit(12, 10, 50)).toBe(100);
  expect(positionProfit(8, 10, 50)).toBe(-100);
});
