import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CandleChart, type Candle } from "./CandleChart";
import {
  demoPortfolioValue,
  executeDemoTrade,
  INITIAL_DEMO_PORTFOLIO,
  type DemoPortfolio,
} from "@/lib/demo-market";
import { fmtMoney } from "@/lib/money";

type DemoStock = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  seed: number;
};

const DEMO_STOCKS: DemoStock[] = [
  { symbol: "SISC", name: "SISC Holdings", price: 42.8, change: 3.12, seed: 7 },
  { symbol: "ORBT", name: "Orbit Systems", price: 18.35, change: -1.48, seed: 19 },
  { symbol: "NOVA", name: "Nova Mobility", price: 76.2, change: 0.84, seed: 31 },
  { symbol: "MARS", name: "Mars Logistics", price: 9.74, change: -0.36, seed: 43 },
];

const STORAGE_KEY = "sisc-local-demo-v1";

function loadPortfolio(): DemoPortfolio {
  if (typeof window === "undefined") return INITIAL_DEMO_PORTFOLIO;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "") as DemoPortfolio;
    if (!Number.isFinite(parsed.cash) || typeof parsed.positions !== "object") throw new Error();
    return parsed;
  } catch {
    return INITIAL_DEMO_PORTFOLIO;
  }
}

function createCandles(stock: DemoStock): Candle[] {
  const start = stock.price / (1 + stock.change / 100);
  return Array.from({ length: 30 }, (_, index) => {
    const progress = index / 29;
    const trend = start + (stock.price - start) * progress;
    const wave = Math.sin((index + stock.seed) * 0.83) * stock.price * 0.012;
    const close = index === 29 ? stock.price : trend + wave;
    const open =
      index === 0 ? start : trend + Math.sin((index + stock.seed - 1) * 0.83) * stock.price * 0.012;
    const spread = stock.price * (0.008 + ((index * stock.seed) % 5) * 0.0015);
    return {
      t: Date.now() - (29 - index) * 360_000,
      o: open,
      h: Math.max(open, close) + spread,
      l: Math.max(0.01, Math.min(open, close) - spread),
      c: close,
      v: 420 + ((index * 173 + stock.seed * 97) % 1_900),
    };
  });
}

const errorCopy = {
  invalid_quantity: "수량을 1주 이상 입력하세요.",
  insufficient_cash: "보유 현금이 부족합니다.",
  insufficient_shares: "보유 수량이 부족합니다.",
};

export function LocalDemoApp() {
  const [portfolio, setPortfolio] = useState(loadPortfolio);
  const [selectedSymbol, setSelectedSymbol] = useState(DEMO_STOCKS[0].symbol);
  const [quantity, setQuantity] = useState("1");
  const [message, setMessage] = useState("브라우저에 자동 저장됩니다.");

  const stock = DEMO_STOCKS.find((item) => item.symbol === selectedSymbol) ?? DEMO_STOCKS[0];
  const prices = Object.fromEntries(DEMO_STOCKS.map((item) => [item.symbol, item.price]));
  const position = portfolio.positions[stock.symbol] ?? { quantity: 0, averagePrice: 0 };
  const candles = useMemo(() => createCandles(stock), [stock]);
  const totalValue = demoPortfolioValue(portfolio, prices);
  const positionValue = position.quantity * stock.price;
  const profit = position.quantity * (stock.price - position.averagePrice);

  function save(next: DemoPortfolio) {
    setPortfolio(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function trade(side: "buy" | "sell") {
    const result = executeDemoTrade(portfolio, stock.symbol, stock.price, Number(quantity), side);
    if (!result.ok) {
      setMessage(errorCopy[result.reason]);
      return;
    }
    save(result.portfolio);
    setMessage(
      `${stock.symbol} ${Number(quantity).toLocaleString()}주 ${side === "buy" ? "구매" : "판매"} 완료`,
    );
  }

  function reset() {
    save(INITIAL_DEMO_PORTFOLIO);
    setQuantity("1");
    setMessage("더미 데이터를 초기화했습니다.");
  }

  return (
    <main className="min-h-dvh pb-16">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-5 gap-y-3 px-5 py-5 sm:px-8 lg:px-12">
          <h1 className="text-xl font-bold tracking-[-0.02em]">SISC 거래소</h1>
          <span className="border border-primary bg-primary/15 px-2 py-1 text-xs font-bold text-foreground">
            LOCAL DEMO
          </span>
          <div className="ml-auto flex items-center gap-5">
            <div className="text-right">
              <div className="text-xs font-medium text-muted-foreground">총 자산</div>
              <div className="num font-bold">{fmtMoney(totalValue, "USD")}</div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={reset}>
              <RotateCcw /> 초기화
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-12 lg:py-14">
        <section className="min-w-0">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5 border-b pb-6">
            <div>
              <div className="mb-2 flex items-center gap-3">
                <h2 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">{stock.name}</h2>
                <span className="num border px-2 py-1 text-xs font-bold">{stock.symbol}</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="num text-2xl font-bold">{fmtMoney(stock.price, "USD")}</span>
                <span className={`num font-bold ${stock.change >= 0 ? "text-up" : "text-down"}`}>
                  {stock.change >= 0 ? "+" : ""}
                  {stock.change.toFixed(2)}%
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2" aria-label="더미 종목 선택">
              {DEMO_STOCKS.map((item) => (
                <Button
                  key={item.symbol}
                  type="button"
                  size="sm"
                  variant={item.symbol === stock.symbol ? "default" : "outline"}
                  onClick={() => setSelectedSymbol(item.symbol)}
                >
                  {item.symbol}
                </Button>
              ))}
            </div>
          </div>

          <CandleChart candles={candles} format={(value) => fmtMoney(value, "USD")} />
        </section>

        <aside className="border-t pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <div className="mb-10">
            <h2 className="mb-5 text-lg font-bold">주문</h2>
            <label className="mb-2 block text-sm font-semibold" htmlFor="demo-quantity">
              수량
            </label>
            <Input
              id="demo-quantity"
              inputMode="numeric"
              min={1}
              step={1}
              type="number"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
            <div className="mt-3 flex justify-between text-sm">
              <span className="text-muted-foreground">예상 금액</span>
              <span className="num font-semibold">
                {fmtMoney(stock.price * Math.max(0, Number(quantity) || 0), "USD")}
              </span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button type="button" variant="up" onClick={() => trade("buy")}>
                구매하기
              </Button>
              <Button type="button" variant="down" onClick={() => trade("sell")}>
                판매하기
              </Button>
            </div>
            <p className="mt-4 min-h-5 text-sm font-medium" role="status">
              {message}
            </p>
          </div>

          <div className="border-t pt-8">
            <h2 className="mb-5 text-lg font-bold">내 자산</h2>
            <dl className="space-y-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">현금</dt>
                <dd className="num font-semibold">{fmtMoney(portfolio.cash, "USD")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{stock.symbol} 보유</dt>
                <dd className="num font-semibold">{position.quantity.toLocaleString()}주</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">평균 단가</dt>
                <dd className="num font-semibold">
                  {position.quantity ? fmtMoney(position.averagePrice, "USD") : "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t pt-4">
                <dt className="text-muted-foreground">평가 금액</dt>
                <dd className="num font-semibold">{fmtMoney(positionValue, "USD")}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">평가 손익</dt>
                <dd className={`num font-bold ${profit >= 0 ? "text-up" : "text-down"}`}>
                  {profit >= 0 ? "+" : ""}
                  {fmtMoney(profit, "USD")}
                </dd>
              </div>
            </dl>
          </div>

          <p className="mt-10 border-t pt-6 text-sm leading-6 text-muted-foreground">
            Supabase와 결제는 이 모드에서 연결되지 않습니다.
          </p>
        </aside>
      </div>
    </main>
  );
}
