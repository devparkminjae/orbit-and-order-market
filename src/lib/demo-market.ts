export type DemoPosition = {
  quantity: number;
  averagePrice: number;
};

export type DemoPortfolio = {
  cash: number;
  positions: Record<string, DemoPosition>;
};

export type DemoTradeResult =
  | { ok: true; portfolio: DemoPortfolio }
  | { ok: false; reason: "invalid_quantity" | "insufficient_cash" | "insufficient_shares" };

export const INITIAL_DEMO_PORTFOLIO: DemoPortfolio = {
  cash: 5_000,
  positions: {},
};

export function executeDemoTrade(
  portfolio: DemoPortfolio,
  symbol: string,
  price: number,
  quantity: number,
  side: "buy" | "sell",
): DemoTradeResult {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, reason: "invalid_quantity" };
  }

  const current = portfolio.positions[symbol] ?? { quantity: 0, averagePrice: 0 };

  if (side === "buy") {
    const cost = price * quantity;
    if (cost > portfolio.cash) return { ok: false, reason: "insufficient_cash" };

    const nextQuantity = current.quantity + quantity;
    const nextAverage = (current.quantity * current.averagePrice + quantity * price) / nextQuantity;

    return {
      ok: true,
      portfolio: {
        cash: portfolio.cash - cost,
        positions: {
          ...portfolio.positions,
          [symbol]: { quantity: nextQuantity, averagePrice: nextAverage },
        },
      },
    };
  }

  if (quantity > current.quantity) return { ok: false, reason: "insufficient_shares" };

  const positions = { ...portfolio.positions };
  const remaining = current.quantity - quantity;
  if (remaining === 0) delete positions[symbol];
  else positions[symbol] = { ...current, quantity: remaining };

  return {
    ok: true,
    portfolio: {
      cash: portfolio.cash + price * quantity,
      positions,
    },
  };
}

export function demoPortfolioValue(portfolio: DemoPortfolio, prices: Record<string, number>) {
  return Object.entries(portfolio.positions).reduce(
    (total, [symbol, position]) => total + position.quantity * (prices[symbol] ?? 0),
    portfolio.cash,
  );
}
