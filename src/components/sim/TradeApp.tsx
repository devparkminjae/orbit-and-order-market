import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAdminAccess } from "@/hooks/use-admin-access";
import { getAdminPanelData, setPaymentAvailability } from "@/lib/admin.functions";
import { AdminAccounts } from "./AdminAccounts";
import { AdminCompanies } from "./AdminCompanies";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LANGS, useT, type Lang } from "@/lib/i18n";
import { CURRENCIES, fmtMoney, fmtNum, type Currency } from "@/lib/money";
import { CandleChart, buildCandles } from "./CandleChart";
import { CompanyPanel } from "./CompanyPanel";
import { companyLogoUrl } from "@/lib/company-media";
import { AiControls } from "./AiControls";
import { AdminIssueStock } from "./AdminIssueStock";
import { WealthRankings } from "./WealthRankings";
import { MarketIndices } from "./MarketIndices";
import { quickQuantity, positionProfit } from "@/lib/order-rules";
import { affordableBuyQuantity, buyerFee } from '@/lib/finance-rules';
import { WorldNewsButton, WorldNewsFeed, WorldNewsPublisher } from "./WorldNews";
import { EconomicMarket } from "./EconomicMarket";
import type { MarketSort } from "@/lib/market-rules";
import { marketLabel } from "@/lib/market-rules";
import { AiChartControls } from "./AiChartControls";
import { AssetReports } from "./AssetReports";
import { Crown, Globe2, Search as SearchIcon } from "lucide-react";
import { useSpectator, type SpectatorCandle } from '@/lib/spectator';
import { readSpectatorMarket } from '@/lib/spectator.functions';
import { createPayAppPayment, getPaymentAvailability } from "@/lib/payapp.functions";

export type Account = {
  id: string;
  username: string;
  cash: number;
  language: string | null;
  currency: string;
  country?: string | null;
  plan: string;
  plan_expires_at: string | null;
};
type Stock = {
  id: string;
  symbol: string;
  name: string;
  logo_url: string | null;
  market: string;
  last_price: number;
  total_shares: number;
  delisted: boolean;
};

export function TradeApp({
  account,
  refreshAccount,
  view,
  marketSort,
  selectedStock,
  onLogin,
}: {
  account: Account;
  refreshAccount: () => void;
  view: "trade" | "market";
  marketSort: MarketSort;
  selectedStock?: string | undefined;
  onLogin?: () => void;
}) {
  const t = useT();
  const spectator = useSpectator();
  const guest = spectator !== null;
  const publicRead = useServerFn(readSpectatorMarket);
  const isAdmin = useAdminAccess(account.id);
  const planActive =
    !!account.plan_expires_at && new Date(account.plan_expires_at).getTime() > Date.now();
  const activePlan = planActive ? account.plan : "free";
  const hasProPlus = isAdmin || activePlan === "pro_plus";
  const qc = useQueryClient();
  const [guestCurrency, setGuestCurrency] = useState<Currency>('USD');
  const cur = guest ? guestCurrency : account.currency as Currency;
  const money = (n: number) => fmtMoney(n, cur);
  const [stockId, setStockId] = useState<string | null>(null);
  const [tab, setTab] = useState<"chart" | "book" | "news" | "info" | "admin">("chart");
  const [range, setRange] = useState<"3h" | "1d">("3h");
  const [plansOpen, setPlansOpen] = useState(false);
  const [paymentPhone, setPaymentPhone] = useState("");
  const [paymentBusy, setPaymentBusy] = useState<"pro" | "pro_plus" | null>(null);
  const startPayment = useServerFn(createPayAppPayment);
  const loadPaymentAvailability = useServerFn(getPaymentAvailability);
  const paymentAvailability = useQuery({
    queryKey: ["paymentAvailability"],
    enabled: !guest,
    queryFn: () => loadPaymentAvailability(),
    refetchInterval: 30_000,
  });
  const [search, setSearch] = useState("");
  const publicationAccess=useQuery({queryKey:['publicationAccess',account.id],enabled:!guest,refetchInterval:10000,queryFn:async()=>{
    const {data,error}=await supabase.rpc('can_publish_world_news'); if(error)throw error;return data===true;
  }});
  const aiStatus = useQuery({
    queryKey: ["aiStatus"],
    enabled: !guest,
    refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("ai_status");
      if (error) throw error;
      return data as { active_count: number };
    },
  });

  // AI traders: any connected player nudges the throttled server tick.
  useEffect(() => {
    if (guest) return;
    let inFlight=false; let stopped=false; let failures=0;
    const tick = async () => {
      if(inFlight||stopped) return;
      inFlight=true;
      try {
        const {error}=await supabase.rpc('bot_tick');
        if(error) {failures++;if(failures===3&&!stopped)toast.error(t('aiUnavailable'));}
        else failures=0;
      } catch {failures++;} finally {inFlight=false;}
    };
    void tick();
    const id = setInterval(()=>void tick(), 5000);
    return () => {stopped=true;clearInterval(id);};
  }, [account.id,t,guest]);

  const stocks = useQuery({
    queryKey: ["stocks",account.id],
    enabled: !guest,
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase.from("stocks").select("*").order("created_at");
      if (error) throw error;
      return (await Promise.all(
        (data ?? []).map(async (s) => ({
          ...s,
          logo_url: await qc.fetchQuery({queryKey:['companyLogo',account.id,s.logo_url],queryFn:()=>companyLogoUrl(s.logo_url),staleTime:30*60*1000,gcTime:35*60*1000}),
          last_price: Number(s.last_price),
        })),
      )) as Stock[];
    },
  });
  const stockRows = spectator?.stocks ?? stocks.data ?? [];
  const listed = stockRows.filter((s) => !s.delisted || isAdmin);
  const stock = listed.find((s) => s.id === (selectedStock ?? stockId)) ?? listed[0];
  const sid = stock?.id;

  const bucket = range === "3h" ? 360 : 86400;
  const count = range === "3h" ? 30 : 10;
  const candles = useQuery({
    queryKey: ["candles", sid, range, "sma-history"],
    enabled: !!sid && view === 'trade' && tab === 'chart',
    refetchInterval: 4000,
    ...(spectator?.chart && spectator.chart.stockId === sid && range === "3h" ? { initialData: spectator.chart.rows } : {}),
    queryFn: async () => {
      if (!sid) return [];
      if (guest) return await publicRead({ data: { kind: "candles", stock: sid, bucket, count: count + 9 } }) as unknown as SpectatorCandle[];
      const { data, error } = await supabase.rpc("candles", {
        p_stock: sid,
        p_bucket: bucket,
        p_count: count + 9,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
  const book = useQuery({
    queryKey: ["book", sid],
    enabled: !!sid && view === 'trade',
    refetchInterval: 3000,
    queryFn: async () => {
      if (!sid) return [];
      if (guest) return await publicRead({ data: { kind: "book", stock: sid } }) as unknown as { side: string; price: number; qty: number }[];
      return (await supabase.rpc("order_book", { p_stock: sid })).data ?? [];
    },
  });
  const myOrders = useQuery({
    queryKey: ["myOrders", sid],
    enabled: !!sid && !guest,
    refetchInterval: 3000,
    queryFn: async () => sid ?
      (
        await supabase
          .from("orders")
          .select("*")
          .eq("stock_id", sid)
          .eq("status", "open")
          .order("created_at", { ascending: false })
      ).data ?? [] : [],
  });
  const holding = useQuery({
    queryKey: ["holding", sid],
    enabled: !!sid && !guest,
    refetchInterval: 3000,
    queryFn: async () => sid ?
      (await supabase.from("holdings").select("*").eq("stock_id", sid).maybeSingle()).data : null,
  });
  const info = useQuery({
    queryKey: ["info", sid],
    enabled: !!sid && tab === "info",
    refetchInterval: 6000,
    queryFn: async () => guest && sid ? await publicRead({ data: { kind: "info", stock: sid } }) as unknown as { volume_24h: number; total_shares: number; ceo?: string; ceo_net_worth?: number } : sid ?
      (await supabase.rpc("stock_info", { p_stock: sid })).data as {
        volume_24h: number;
        ceo: string | null;
        ceo_net_worth: number | null;
        total_shares: number;
      } | null : null,
  });

  useEffect(() => {
    if (guest) return;
    const id = setInterval(refreshAccount, 3000);
    return () => clearInterval(id);
  }, [refreshAccount,guest]);

  const chartCandles = useMemo(
    () => buildCandles((candles.data ?? []) as never, bucket, count + 9, stock?.last_price ?? 1),
    [candles.data, bucket, count, stock?.last_price],
  );
  const candleData = chartCandles.slice(-count);
  const candleHistory = chartCandles.slice(0, -count);
  const firstOpen = candleData[0]?.o ?? stock?.last_price ?? 0;
  const change = stock && firstOpen ? ((stock.last_price - firstOpen) / firstOpen) * 100 : 0;

  function refreshAll() {
    for(const key of ['stocks','book','myOrders','holding','candles','info','wealthRankings','economicMarket']) void qc.invalidateQueries({queryKey:[key]});
    refreshAccount();
  }

  async function setPrefs(language: string | null, currency: string | null) {
    if (guest) {
      if (currency && CURRENCIES.includes(currency as Currency)) setGuestCurrency(currency as Currency);
      return;
    }
    await supabase.rpc("set_prefs", {
      p_language: language as string,
      p_currency: currency as string,
    });
    refreshAccount();
  }

  if (!stock) return <main className="p-10"><h1 className="text-2xl font-bold">SISC</h1><p className="py-6 text-muted-foreground">{t("empty")}</p>{guest && <Button onClick={onLogin}>로그인해서 거래하기</Button>}</main>;

  return (
    <div className="min-h-dvh pb-16">
      {/* Top bar */}
      <header className="flex min-h-20 items-center gap-4 border-b bg-background px-5 py-4 text-foreground sm:px-8 lg:px-10">
        <Link
          to="/"
          search={{ view: "trade", sort: marketSort }}
          className="shrink-0 text-lg font-bold tracking-[-0.03em]"
        >
          SISC
        </Link>
        <nav
          aria-label="Primary"
          className="flex items-center gap-1 border-l border-foreground/20 pl-4"
        >
          <Button asChild variant={view === "market" ? "default" : "ghost"} size="sm">
            <Link to="/" search={{ view: "market", sort: marketSort }}>
              <Globe2 aria-hidden="true" />
              {t("market")}
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <Link to="/" search={{ view: "market", sort: marketSort }}>
              <SearchIcon aria-hidden="true" />
              {t("search")}
            </Link>
          </Button>
        </nav>
        <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
          {guest ? <Button size="sm" onClick={onLogin}>로그인해서 거래하기</Button> : <>
          <span className="num min-w-0 truncate text-sm text-muted-foreground">
            <span className="hidden sm:inline">{t("cash")} </span>
            <b className="text-foreground">{money(account.cash)}</b>
          </span>
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="max-w-28 truncate text-sm font-semibold">{account.username}</span>
            {isAdmin && (
              <span className="shrink-0 border border-primary px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-[0.08em] text-primary">
                ADMIN
              </span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={async () => { await qc.cancelQueries(); qc.clear(); await supabase.auth.signOut(); }}>
            {t("logout")}
          </Button>
          </>}
        </div>
      </header>
      <div className="flex items-center gap-2 overflow-x-auto border-b bg-background px-5 py-4 text-xs [scrollbar-width:none] sm:px-8 lg:px-10 [&::-webkit-scrollbar]:hidden">
        {!guest && <WealthRankings currency={cur} userId={account.id} cash={account.cash} administrator={isAdmin} onDone={refreshAccount} />}
        <MarketIndices stocks={stockRows} currency={cur} admin={isAdmin} />
        <WorldNewsButton stocks={stockRows} canPublish={!guest && publicationAccess.data===true} onDone={refreshAll} />
        {!guest && <CompanyPanel
          admin={hasProPlus}
          account={account}
          onDone={refreshAll}
          onListed={(id) => {
            setStockId(id);
            setTab("chart");
            refreshAll();
          }}
        />}
        {!guest && <Button
          variant="ghost"
          size="sm"
          onClick={() => setPlansOpen(true)}
          className="text-primary"
        >
          <Crown aria-hidden="true" />
          {isAdmin
            ? "PRO+"
            : activePlan === "pro_plus"
              ? "PRO+"
              : activePlan === "pro"
                ? "PRO"
                : t("pro")}
        </Button>}
        <div className="ml-auto flex shrink-0 items-center gap-1 border-l pl-2">
          {CURRENCIES.map((c) => (
            <button
              key={c}
              onClick={() => setPrefs(null, c)}
              aria-pressed={c === cur}
              className={`num min-h-8 px-2 ${c === cur ? "bg-foreground text-background" : "text-muted-foreground hover:bg-accent"}`}
            >
              {c}
            </button>
          ))}
          {!guest && <select
            aria-label="Language"
            value={account.language ?? "ko"}
            onChange={(e) => setPrefs(e.target.value, null)}
            className="min-h-8 border bg-background px-2"
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>}
          {!guest && <span className="flex items-center gap-1 whitespace-nowrap px-2 text-muted-foreground">
            <span className="h-2 w-2 animate-pulse rounded-full bg-up" />
            {t("aiTraders")} ×{aiStatus.data?.active_count ?? "…"}
          </span>}
        </div>
      </div>

      {view === "market" ? (
        <div className="px-5 py-8 sm:px-8 lg:px-10">
          <EconomicMarket
            stocks={listed}
            sort={marketSort}
            search={search}
            onSearch={setSearch}
            onSelect={(id) => {
              setStockId(id);
              setTab("chart");
              setSearch("");
            }}
            money={money}
            admin={isAdmin}
          />
        </div>
      ) : (
        <>
          {/* Stock header */}
          <section className="flex flex-wrap items-end gap-6 border-b bg-background px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
            <div className="flex h-14 w-14 items-center justify-center border-2 border-foreground bg-background text-sm font-bold">
              {stock.logo_url ? (
                <img src={stock.logo_url} alt="" className="h-full w-full object-cover" />
              ) : (
                stock.symbol.slice(0, 2)
              )}
            </div>
            <div>
              <div className="font-medium text-muted-foreground">
                {marketLabel(stock.market)} {stock.delisted && `· ${t("delisted")}`}
              </div>
              <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">
                {stock.name}{" "}
                <span className="num text-base text-muted-foreground">{stock.symbol}</span>
              </h1>
            </div>
            <div className="ml-auto text-right">
              <div
                className={`num text-4xl font-bold tracking-[-0.03em] ${change >= 0 ? "text-up" : "text-down"}`}
              >
                {money(stock.last_price)}
              </div>
              <div className={`num text-sm ${change >= 0 ? "text-up" : "text-down"}`}>
                {change >= 0 ? "▲" : "▼"} {change.toFixed(2)}%
              </div>
            </div>
          </section>

          <div className="grid px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:px-10">
            <section className="min-w-0 lg:border-r">
              <nav
                aria-label="Stock views"
                className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {(["chart", "book", "news", "info", ...(isAdmin ? ["admin"] : [])] as const).map(
                  (k) => (
                    <button
                      key={k}
                      onClick={() => setTab(k as typeof tab)}
                      className={`-mb-px min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold ${tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
                    >
                      {t(k === "book" ? "orderbook" : (k as "chart"))}
                    </button>
                  ),
                )}
              </nav>

              <div className="border-b py-8 lg:pr-10">
                {tab === "chart" && (
                  <>
                    {candles.isPending ? (
                      <div className="flex h-[340px] items-center justify-center text-sm text-muted-foreground">
                        {t("loading")}
                      </div>
                    ) : candles.isError ? (
                      <div className="flex h-[340px] flex-col items-center justify-center gap-3 border-y text-sm text-muted-foreground">
                        <span>{t("chartLoadFailed")}</span>
                        <Button size="sm" variant="outline" onClick={() => void candles.refetch()}>
                          {t("retry")}
                        </Button>
                      </div>
                    ) : (
                      <CandleChart candles={candleData} history={candleHistory} format={money} />
                    )}
                    <div className="mt-3 flex flex-wrap items-start gap-2">
                      {(["3h", "1d"] as const).map((r) => (
                        <Button
                          key={r}
                          size="sm"
                          variant={range === r ? "default" : "secondary"}
                          onClick={() => setRange(r)}
                        >
                          {t(r === "3h" ? "range3h" : "range1d")}
                        </Button>
                      ))}
                      {isAdmin && (
                        <AiChartControls
                          key={stock.id}
                          stockId={stock.id}
                          currency={cur}
                          disabled={stock.delisted}
                        />
                      )}
                    </div>
                  </>
                )}
                {tab === "book" && (
                  <OrderBook
                    rows={(book.data ?? []) as never}
                    money={money}
                    last={stock.last_price}
                  />
                )}
                {tab === "news" && <WorldNewsFeed />}
                {tab === "info" && (
                  <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Stat
                      label={t("volume24h")}
                      value={money(Number(info.data?.volume_24h ?? 0))}
                    />
                    {info.data?.ceo_net_worth != null && (
                      <Stat
                        label={`${t("ceoWorth")}${info.data.ceo ? ` (${info.data.ceo})` : ""}`}
                        value={money(Number(info.data.ceo_net_worth))}
                      />
                    )}
                    <Stat
                      label={t("totalShares")}
                      value={fmtNum(Number(info.data?.total_shares ?? stock.total_shares))}
                    />
                  </div>
                  <AssetReports key={stock.id} stockId={stock.id} stockName={stock.name} currency={cur} admin={isAdmin} onDone={refreshAll} />
                  </>
                )}
                {tab === "admin" && isAdmin && (
                  <AdminPanel
                    key={account.id}
                    userId={account.id}
                    stock={stock}
                    stocks={stocks.data ?? []}
                    onDone={refreshAll}
                  />
                )}
              </div>
            </section>

            <aside className="min-w-0 border-b lg:row-span-2 lg:border-b-0">
              <div className="space-y-px bg-border lg:sticky lg:top-4">
                {guest ? <div className="bg-background px-6 py-10 lg:px-8"><Button size="lg" className="w-full" onClick={onLogin}>로그인해서 거래하기</Button></div> : <><OrderForm
                  side="buy"
                  stock={stock}
                  money={money}
                  cur={cur}
                  onDone={refreshAll}
                  cash={account.cash}
                />
                <OrderForm
                  side="sell"
                  stock={stock}
                  money={money}
                  cur={cur}
                  onDone={refreshAll}
                  max={holding.data?.qty ?? 0}
                /></>}
              </div>
            </aside>

            {!guest && <section className="min-w-0 py-10 lg:pr-10 lg:pt-12">
              <div className="grid gap-6 xl:grid-cols-2">
                <div className="min-w-0">
                  <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                    {t("myOrders")}
                  </h3>
                  {(myOrders.data ?? []).length === 0 ? (
                    <p className="border-y py-4 text-sm text-muted-foreground">{t("noOrders")}</p>
                  ) : (
                    <ul className="divide-y border-y">
                      {(myOrders.data ?? []).map((o) => (
                        <li
                          key={o.id}
                          className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 text-sm"
                        >
                          <span
                            className={`font-semibold ${o.side === "buy" ? "text-up" : "text-down"}`}
                          >
                            {o.side === "buy" ? t("buy") : t("sell")}
                          </span>
                          <span className="num min-w-0 truncate">
                            {money(Number(o.price))} ·{" "}
                            <span className="text-muted-foreground">
                              {fmtNum(o.remaining)} / {fmtNum(o.qty)}
                            </span>
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={async () => {
                              await supabase.rpc("cancel_order", {
                                p_order: o.id,
                              });
                              refreshAll();
                            }}
                          >
                            {t("cancel")}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="min-w-0">
                  <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
                    {t("position")}
                  </h3>
                  {holding.data && holding.data.qty > 0 ? (
                    (() => {
                      const qty = holding.data.qty,
                        avg = Number(holding.data.avg_cost);
                      const total = qty * stock.last_price;
                      const pnl = avg ? ((stock.last_price - avg) / avg) * 100 : 0;
                      const profit = positionProfit(stock.last_price, avg, qty);
                      return (
                        <div className="grid gap-px border bg-border sm:grid-cols-2">
                          <Stat label={t("avgCost")} value={money(avg)} />
                          <Stat label={t("shares")} value={fmtNum(qty)} />
                          <Stat label={t("totalValue")} value={money(total)} />
                          <Stat
                            label={t("pnl")}
                            value={`${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}% · ${profit >= 0 ? "+" : "-"}${money(Math.abs(profit))}`}
                            tone={pnl >= 0 ? "up" : "down"}
                          />
                        </div>
                      );
                    })()
                  ) : (
                    <p className="border-y py-4 text-sm text-muted-foreground">{t("noPosition")}</p>
                  )}
                </div>
              </div>
            </section>}
          </div>
        </>
      )}

      {/* Plans dialog */}
      <Dialog open={plansOpen} onOpenChange={setPlansOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("plansTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {activePlan !== "free" && account.plan_expires_at && (
              <p className="border-y py-3 text-sm">
                현재 {activePlan === "pro_plus" ? "PRO+" : "PRO"} ·{" "}
                {new Date(account.plan_expires_at).toLocaleDateString("ko-KR")}까지
              </p>
            )}
            {paymentAvailability.data?.enabled !== true ? (
              <div className="border-y py-5">
                <p className="font-semibold">결제가 잠시 중단되었습니다.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  결제가 다시 열리면 이 화면에서 이용권을 구매할 수 있습니다.
                </p>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="payment-phone" className="mb-2 block text-sm font-semibold">
                    휴대폰 번호
                  </label>
                  <Input
                    id="payment-phone"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="010-1234-5678"
                    value={paymentPhone}
                    onChange={(event) => setPaymentPhone(event.target.value)}
                  />
                  <p className="mt-2 text-xs text-muted-foreground">
                    결제창을 여는 데만 사용됩니다.
                  </p>
                </div>
                <div className="border p-4">
              <div className="flex justify-between font-bold">
                <span>PRO</span>
                <span className="num">₩3,000{t("perMonth")}</span>
              </div>
              <Button
                className="mt-4 w-full"
                variant="outline"
                disabled={paymentBusy !== null}
                onClick={async () => {
                  setPaymentBusy("pro");
                  try {
                    const result = await startPayment({
                      data: { plan: "pro", phone: paymentPhone },
                    });
                    window.location.assign(result.payUrl);
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "결제창을 열지 못했습니다.",
                    );
                    setPaymentBusy(null);
                  }
                }}
              >
                {paymentBusy === "pro" ? "결제창 여는 중…" : "PRO 결제"}
              </Button>
                </div>
                <div className="border-2 border-primary p-4">
              <div className="flex justify-between font-bold text-primary">
                <span>PRO+</span>
                <span className="num">₩15,000{t("perMonth")}</span>
              </div>
              <Button
                className="mt-4 w-full"
                disabled={paymentBusy !== null}
                onClick={async () => {
                  setPaymentBusy("pro_plus");
                  try {
                    const result = await startPayment({
                      data: { plan: "pro_plus", phone: paymentPhone },
                    });
                    window.location.assign(result.payUrl);
                  } catch (error) {
                    toast.error(
                      error instanceof Error ? error.message : "결제창을 열지 못했습니다.",
                    );
                    setPaymentBusy(null);
                  }
                }}
              >
                {paymentBusy === "pro_plus" ? "결제창 여는 중…" : "PRO+ 결제"}
              </Button>
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  결제 완료 후 30일 동안 이용할 수 있습니다.
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="min-w-0 bg-background p-4">
      <div className="font-medium text-muted-foreground">{label}</div>
      <div
        className={`num mt-2 break-words text-xl font-bold ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : ""}`}
      >
        {value}
      </div>
    </div>
  );
}

function OrderBook({
  rows,
  money,
  last,
}: {
  rows: { side: string; price: number; qty: number }[];
  money: (n: number) => string;
  last: number;
}) {
  const t = useT();
  const asks = rows
    .filter((r) => r.side === "sell")
    .sort((a, b) => Number(b.price) - Number(a.price));
  const bids = rows
    .filter((r) => r.side === "buy")
    .sort((a, b) => Number(b.price) - Number(a.price));
  const maxQ = Math.max(1, ...rows.map((r) => Number(r.qty)));
  const Row = ({ r, tone }: { r: { price: number; qty: number }; tone: "up" | "down" }) => (
    <div className="relative flex justify-between px-3 py-1 text-sm">
      <div
        className={`absolute inset-y-0 right-0 ${tone === "down" ? "bg-down/15" : "bg-up/15"}`}
        style={{ width: `${(Number(r.qty) / maxQ) * 100}%` }}
      />
      <span className={`num relative ${tone === "down" ? "text-down" : "text-up"}`}>
        {money(Number(r.price))}
      </span>
      <span className="num relative">{fmtNum(Number(r.qty))}</span>
    </div>
  );
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-1 flex justify-between px-3 text-xs text-muted-foreground">
        <span>{t("price")}</span>
        <span>{t("qty")}</span>
      </div>
      <div className="text-xs text-muted-foreground">{t("asks")}</div>
      {asks.length ? (
        asks.map((r) => <Row key={"a" + r.price} r={r} tone="down" />)
      ) : (
        <p className="px-3 py-2 text-sm text-muted-foreground">{t("empty")}</p>
      )}
      <div className="num my-2 border-y py-2 text-center text-lg font-bold text-primary">
        {money(last)}
      </div>
      <div className="text-xs text-muted-foreground">{t("bids")}</div>
      {bids.length ? (
        bids.map((r) => <Row key={"b" + r.price} r={r} tone="up" />)
      ) : (
        <p className="px-3 py-2 text-sm text-muted-foreground">{t("empty")}</p>
      )}
    </div>
  );
}

function OrderForm({
  side,
  stock,
  money,
  cur,
  onDone,
  max,
  cash,
}: {
  side: "buy" | "sell";
  stock: Stock;
  money: (n: number) => string;
  cur: Currency;
  onDone: () => void;
  max?: number;
  cash?: number;
}) {
  const t = useT();
  const [mode, setMode] = useState<"market" | "limit">("market");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const q = Math.floor(Number(qty));
  const RATE = { USD: 1, KRW: 1380, JPY: 150, EUR: 0.92 }[cur];

  async function submit() {
    if (busy || !q || q <= 0) return;
    const p = mode === "limit" ? Number(price) / RATE : null;
    if (mode === "limit" && (!p || p <= 0)) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('place_order', {p_stock:stock.id,p_side:side,p_type:mode,p_price:p as number,p_qty:q});
      if(error) throw error;
      const r=data as {filled:number;resting:number;fee:number};
      toast.success(`${t('orderDone')} · ${fmtNum(r.filled)} ${t('orderFilled')}${r.resting?` · ${fmtNum(r.resting)} ${t('orderResting')}`:''}${r.fee?` · ${t('buyerFee')} ${money(r.fee)}`:''}`);
      setQty('');onDone();
    } catch {toast.error(t('actionFailed'));} finally {setBusy(false);}
  }

  return (
    <div className="border-x border-t bg-background lg:border-x-0 lg:border-t-0">
      <div className="border-b p-6 lg:p-8">
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <h2
            className={`shrink-0 whitespace-nowrap text-xl font-bold ${side === "buy" ? "text-up" : "text-down"}`}
          >
            {side === "buy" ? t("buy") : t("sell")}
          </h2>
          <span
            className="num min-w-0 truncate text-right text-muted-foreground"
            title={stock.symbol}
          >
            {stock.symbol}
          </span>
        </div>
      </div>

      <div className="space-y-7 p-6 lg:p-8">
        <fieldset>
          <legend className="mb-2 font-semibold">{t("marketOrder")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["market", "limit"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={`min-h-10 border px-3 text-sm ${mode === value ? "border-foreground bg-foreground font-semibold text-background" : "text-muted-foreground hover:bg-accent"}`}
              >
                {value === "market" ? t("marketOrder") : t("limit")}
              </button>
            ))}
          </div>
        </fieldset>

        {mode === "limit" && (
          <div className="space-y-2">
            <label htmlFor={`order-price-${side}`} className="text-sm font-semibold">
              {t("price")} ({cur})
            </label>
            <Input
              id={`order-price-${side}`}
              type="number"
              min="0"
              step="any"
              placeholder="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor={`order-qty-${side}`} className="text-sm font-semibold">
            {t("qty")}
          </label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
            <Input
              id={`order-qty-${side}`}
              type="number"
              min={1}
              step={1}
              placeholder="0"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
            {([0.5, 1] as const).map((fraction) => (
              <Button
                key={fraction}
                type="button"
                variant="outline"
                className="h-9 shrink-0 px-3"
                onClick={() => {
                  const unitPrice =
                    mode === "limit" && Number(price) > 0 ? Number(price) / RATE : stock.last_price;
                  const n = side==='buy' ? Math.floor(affordableBuyQuantity(cash??0,unitPrice)*fraction) : quickQuantity(side, fraction, {
                    cash: cash ?? 0,
                    price: unitPrice,
                    held: max ?? 0,
                  });
                  setQty(n > 0 ? String(n) : "");
                }}
              >
                {t(fraction === 1 ? "all" : "half")}
              </Button>
            ))}
          </div>
        </div>

        {side === "sell" && (
          <div className="text-sm text-muted-foreground">
            {t("shares")}: <span className="num">{fmtNum(max ?? 0)}</span>
          </div>
        )}
        {q > 0 && (
          <div className="num text-sm text-muted-foreground">
            ≈ {money(q * (mode === "limit" && price ? Number(price) / RATE : stock.last_price))}
          </div>
        )}
        {side==='buy'&&<div className="num text-sm text-muted-foreground">{t('buyerFee')}{q>0&&` · ≈ ${money(buyerFee(q*(mode==='limit'&&price?Number(price)/RATE:stock.last_price)))}`}</div>}
        <Button
          variant={side === "buy" ? "up" : "down"}
          size="lg"
          className="w-full whitespace-nowrap"
          disabled={busy || stock.delisted}
          onClick={submit}
        >
          {busy ? t("loading") : side === "buy" ? t("buy") : t("sell")}
        </Button>
      </div>
    </div>
  );
}

function AdminPanel({
  userId,
  stock,
  stocks,
  onDone,
}: {
  userId: string;
  stock: Stock;
  stocks: Stock[];
  onDone: () => void;
}) {
  const t = useT();
  const loadPanel = useServerFn(getAdminPanelData);
  const news = useQuery({
    queryKey: ["adminPanel", userId],
    queryFn: () => loadPanel(),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnMount: "always",
    refetchInterval: 30_000,
  });
  if (news.isError) return <p className="text-destructive">{t("actionFailed")}</p>;
  if (!news.data || news.data.userId !== userId)
    return <p className="text-muted-foreground">{t("loading")}</p>;
  return (
    <div className="space-y-6">
      <PaymentAvailabilityControl />
      <AdminAccounts userId={userId} />
      <AdminCompanies userId={userId} onDone={onDone} />
      <AiControls onDone={onDone} />
      <AdminIssueStock onDone={onDone} />
      <AdminIssueMore stock={stock} onDone={onDone} />
      <WorldNewsPublisher stocks={stocks} onDone={onDone} />
      <ul className="divide-y">
        {news.data.news.map((n) => (
          <li key={n.id} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{n.title}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const { data, error } = await supabase
                  .from("news")
                  .delete()
                  .eq("id", n.id)
                  .select("id");
                if (error || !data?.length) {
                  toast.error(error?.message ?? t("actionFailed"));
                  return;
                }
                await news.refetch();
                onDone();
              }}
            >
              {t("delete")}
            </Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3 border-t pt-4">
        <span className="text-sm">
          {stock.symbol}: {stock.delisted ? t("delisted") : t("listed")}
        </span>
        <Button
          variant="destructive"
          size="sm"
          onClick={async () => {
            const { error } = await supabase.rpc("admin_set_delisted", {
              p_stock: stock.id,
              p_delisted: !stock.delisted,
            });
            if (error) toast.error(error.message);
            else onDone();
          }}
        >
          {stock.delisted ? t("relist") : t("delist")}
        </Button>
      </div>
    </div>
  );
}

function PaymentAvailabilityControl() {
  const qc = useQueryClient();
  const loadPaymentAvailability = useServerFn(getPaymentAvailability);
  const changePaymentAvailability = useServerFn(setPaymentAvailability);
  const [busy, setBusy] = useState(false);
  const status = useQuery({
    queryKey: ["paymentAvailability"],
    queryFn: () => loadPaymentAvailability(),
    refetchInterval: 30_000,
  });
  const enabled = status.data?.enabled === true;

  async function toggle() {
    setBusy(true);
    try {
      const next = await changePaymentAvailability({ data: { enabled: !enabled } });
      qc.setQueryData(["paymentAvailability"], next);
      toast.success(next.enabled ? "결제를 켰습니다." : "결제를 중단했습니다.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "설정을 변경하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="border p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold">결제 설정</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            현재 결제는 {enabled ? "켜져 있습니다." : "중단되어 있습니다."}
          </p>
        </div>
        <Button
          type="button"
          variant={enabled ? "destructive" : "default"}
          disabled={busy || status.isPending}
          onClick={toggle}
        >
          {busy ? "변경 중…" : enabled ? "결제 끄기" : "결제 켜기"}
        </Button>
      </div>
    </section>
  );
}

function AdminIssueMore({ stock, onDone }: { stock: Stock; onDone: () => void }) {
  const t = useT();
  const [shares, setShares] = useState("");
  const [busy, setBusy] = useState(false);
  async function issue() {
    const n = Math.floor(Number(shares));
    if (!n || n < 1) return;
    setBusy(true);
    const { error } = await supabase.rpc("admin_issue_more_shares", {
      p_stock: stock.id,
      p_shares: n,
    });
    setBusy(false);
    if (error) {
      toast.error(t("actionFailed"));
      return;
    }
    toast.success(`${t("issueMoreDone")} · ${fmtNum(n)}`);
    setShares("");
    onDone();
  }
  return (
    <div className="space-y-2 border p-4">
      <h3 className="font-semibold">
        {t("issueMore")} · {stock.name}
      </h3>
      <div className="text-xs text-muted-foreground">
        {t("totalShares")}: <span className="num">{fmtNum(stock.total_shares)}</span>
      </div>
      <div className="flex gap-2">
        <Input
          type="number"
          min={1}
          step={1}
          placeholder={t("issueShares")}
          value={shares}
          onChange={(e) => setShares(e.target.value)}
          disabled={busy || stock.delisted}
        />
        <Button onClick={issue} disabled={busy || stock.delisted || !(Number(shares) >= 1)}>
          {t("issueMore")}
        </Button>
      </div>
    </div>
  );
}

export type { Lang };
