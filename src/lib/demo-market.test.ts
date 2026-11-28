import { describe, expect, it } from "vitest";
import { demoPortfolioValue, executeDemoTrade, INITIAL_DEMO_PORTFOLIO } from "./demo-market";

describe("demo market", () => {
  it("buys shares and calculates a weighted average", () => {
    const first = executeDemoTrade(INITIAL_DEMO_PORTFOLIO, "SISC", 10, 10, "buy");
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = executeDemoTrade(first.portfolio, "SISC", 20, 10, "buy");
    expect(second.ok).toBe(true);
    if (!second.ok) return;

    expect(second.portfolio.cash).toBe(4_700);
    expect(second.portfolio.positions.SISC).toEqual({ quantity: 20, averagePrice: 15 });
  });

  it("rejects trades beyond the available balance or position", () => {
    expect(executeDemoTrade(INITIAL_DEMO_PORTFOLIO, "SISC", 100, 51, "buy")).toEqual({
      ok: false,
      reason: "insufficient_cash",
    });
    expect(executeDemoTrade(INITIAL_DEMO_PORTFOLIO, "SISC", 100, 1, "sell")).toEqual({
      ok: false,
      reason: "insufficient_shares",
    });
  });

  it("marks the portfolio to current prices", () => {
    const result = executeDemoTrade(INITIAL_DEMO_PORTFOLIO, "SISC", 10, 10, "buy");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(demoPortfolioValue(result.portfolio, { SISC: 12 })).toBe(5_020);
  });
});
