import { expect, it } from "vitest";
import { totalWealth } from "./wealth-rules";

it("total wealth includes cash and stock value", () => {
  expect(totalWealth({ cash: 5000, reserved_cash: 0, stock_value: 2000 })).toBe(7000);
});
it("buy reservations still count as player wealth", () => {
  expect(totalWealth({ cash: 4500, reserved_cash: 500, stock_value: 2000 })).toBe(7000);
});
it("sell-reserved shares retain their current value", () => {
  expect(totalWealth({ cash: 5000, reserved_cash: 0, stock_value: (50 + 50) * 20 })).toBe(7000);
});