import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useT } from "@/lib/i18n";
import { fmtNum } from "@/lib/money";
import { sortMarketStocks, marketLabel, type MarketSort, type MarketMetric } from "@/lib/market-rules";
import { useSpectator } from '@/lib/spectator';
import { MarketTreemap } from "./MarketTreemap";

type StockRow = { id: string; name: string; symbol: string; market: string; logo_url: string | null; last_price: number; total_shares: number; delisted: boolean };

export function EconomicMarket({ stocks, sort, search, onSearch, onSelect, money, admin }: {
  stocks: StockRow[]; sort: MarketSort; search: string; onSearch: (value: string) => void; onSelect: (id: string) => void; money: (value: number) => string; admin: boolean;
}) {
  const t = useT();
  const spectator = useSpectator();
  const metrics = useQuery({
    queryKey: ["economicMarketMetrics"], refetchInterval: 6000,
    initialData: spectator?.metrics,
    queryFn: async (): Promise<MarketMetric[]> => {
      if (spectator) return spectator.metrics;
      const { data, error } = await supabase.rpc("economic_market_metrics");
      if (error) throw error;
      return (data ?? []).map(row => ({ stock_id: row.stock_id, trading_value: Number(row.trading_value), volume: Number(row.volume), change_pct: Number(row.change_pct) }));
    },
  });
  const rows = sortMarketStocks(stocks.filter(s => !s.delisted && (sort === "market" || (s.name + s.symbol).toLowerCase().includes(search.toLowerCase()))), metrics.data ?? [], sort);
  const byId = new Map((metrics.data ?? []).map(row => [row.stock_id, row]));
  return (
    <section className="py-5" aria-labelledby="economic-market-title">
      <div className="mb-5 flex items-center gap-3">
        <Button asChild size="icon" variant="ghost" title={t("chart")}><Link to="/" search={{ view: "trade" }} aria-label={t("chart")}><ArrowLeft /></Link></Button>
        <h1 id="economic-market-title" className="text-2xl font-bold">{t("market")}</h1>
        <span className="ml-auto num text-xs text-muted-foreground">{t(sort === "value" || sort === "volume" ? "recent6m" : "dailyChange")}</span>
      </div>
      <nav className="flex flex-wrap gap-2 border-b pb-3" aria-label={t("market")}>
        {(["value", "volume", "rising", "market"] as const).map(mode => (
          <Button asChild key={mode} size="sm" variant={sort === mode ? "default" : "secondary"}>
            <Link to="/" search={{ view: "market", sort: mode }}>{t(mode === "value" ? "highestValue" : mode === "volume" ? "highestVolume" : mode === "rising" ? "fastRising" : "marketGroup")}</Link>
          </Button>
        ))}
      </nav>
      {sort !== "market" && <Input className="my-4 max-w-md" value={search} onChange={event => onSearch(event.target.value)} placeholder={t("searchPh")} aria-label={t("search")} />}
      {metrics.isError ? <div role="alert" className="flex items-center gap-3 py-6 text-sm text-destructive">{t("actionFailed")}<Button variant="outline" size="sm" onClick={() => metrics.refetch()}>{t("retry")}</Button></div> : metrics.isPending ? <p className="py-6 text-muted-foreground">{t("loading")}</p> : rows.length === 0 ? <p className="py-6 text-muted-foreground">{t("empty")}</p> : (
        sort === "market" ? <MarketTreemap stocks={stocks.filter(s => !s.delisted)} metrics={metrics.data ?? []} onSelect={onSelect} admin={admin} /> : <div>
          {rows.map((stock, i) => {
            const metric = byId.get(stock.id);
            const change = metric?.change_pct ?? 0;
            return <div key={stock.id}>
              <Button asChild variant="ghost" className="h-auto w-full justify-start rounded-none border-b px-1 py-4 text-left">
                <Link to="/" search={{ view: "trade", stock: stock.id }} onClick={() => onSelect(stock.id)}>
                  <span className="num w-6 shrink-0 text-xs text-muted-foreground">{i + 1}</span>
                  <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded border bg-muted text-xs text-primary">{stock.logo_url ? <img src={stock.logo_url} alt="" className="size-full object-cover" /> : stock.symbol.slice(0, 2)}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 sm:gap-x-6 ${change > 0 ? "text-up" : change < 0 ? "text-down" : "text-foreground"}`}>
                      <span className="whitespace-normal break-all font-semibold">{stock.name}</span>
                      <span className={`num text-xs sm:text-sm ${change > 0 ? "text-up" : change < 0 ? "text-down" : "text-muted-foreground"}`}>{change > 0 ? "+" : ""}{change.toFixed(2)}%</span>
                      <span className="num text-xs sm:text-sm">{money(stock.last_price)}</span>
                    </span>
                    <span className="mt-1 flex flex-wrap justify-between gap-1 text-xs text-muted-foreground"><span>{marketLabel(stock.market)}</span>{sort === "value" ? <span className="num">{t("tradingValue")} {money(metric?.trading_value ?? 0)}</span> : sort === "volume" ? <span className="num">{t("chartVolume")} {fmtNum(metric?.volume ?? 0)}</span> : null}</span>
                  </span>
                  <ArrowRight className="hidden text-muted-foreground sm:block" />
                </Link>
              </Button>
            </div>;
          })}
        </div>
      )}
    </section>
  );
}