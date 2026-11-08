import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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
import { WorldNewsButton, WorldNewsFeed, WorldNewsPublisher } from "./WorldNews";

export type Account = {
  id: string; username: string; cash: number; is_admin: boolean; language: string | null; currency: string; country?: string | null;
};
type Stock = { id: string; symbol: string; name: string; logo_url: string | null; market: string; last_price: number; total_shares: number; delisted: boolean };

const MARKET_LABEL: Record<string, string> = { GLOBAL: "Global Major", USA: "USA Major", KOR: "Korea Major", JPN: "Japan Major" };

export function TradeApp({ account, refreshAccount }: { account: Account; refreshAccount: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const cur = account.currency as Currency;
  const money = (n: number) => fmtMoney(n, cur);
  const [stockId, setStockId] = useState<string | null>(null);
  const [tab, setTab] = useState<"chart" | "book" | "news" | "info" | "admin">("chart");
  const [range, setRange] = useState<"3h" | "1d">("3h");
  const [marketOpen, setMarketOpen] = useState(false);
  const [plansOpen, setPlansOpen] = useState(false);
  const [search, setSearch] = useState("");
  const aiStatus = useQuery({ queryKey: ["aiStatus"], refetchInterval: 5000, queryFn: async () => {
    const {data,error} = await supabase.rpc("ai_status"); if(error) throw error;
    return data as {active_count:number};
  }});

  // AI traders: any connected player nudges the throttled server tick.
  useEffect(() => {
    const tick = () => supabase.rpc("bot_tick").then(() => {});
    tick();
    const id = setInterval(tick, 5000);
    return () => clearInterval(id);
  }, []);

  const stocks = useQuery({
    queryKey: ["stocks"],
    refetchInterval: 3000,
    queryFn: async () => {
      const { data, error } = await supabase.from("stocks").select("*").order("created_at");
      if (error) throw error;
      return await Promise.all((data ?? []).map(async (s) => ({ ...s, logo_url: await companyLogoUrl(s.logo_url), last_price: Number(s.last_price) }))) as Stock[];
    },
  });
  const listed = (stocks.data ?? []).filter((s) => !s.delisted || account.is_admin);
  const stock = listed.find((s) => s.id === stockId) ?? listed[0];
  const sid = stock?.id;

  const bucket = range === "3h" ? 360 : 86400;
  const count = range === "3h" ? 30 : 10;
  const candles = useQuery({
    queryKey: ["candles", sid, range],
    enabled: !!sid,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("candles", { p_stock: sid!, p_bucket: bucket, p_count: count });
      if (error) throw error;
      return data ?? [];
    },
  });
  const book = useQuery({
    queryKey: ["book", sid],
    enabled: !!sid,
    refetchInterval: 3000,
    queryFn: async () => (await supabase.rpc("order_book", { p_stock: sid! })).data ?? [],
  });
  const myOrders = useQuery({
    queryKey: ["myOrders", sid],
    enabled: !!sid,
    refetchInterval: 3000,
    queryFn: async () =>
      (await supabase.from("orders").select("*").eq("stock_id", sid!).eq("status", "open").order("created_at", { ascending: false })).data ?? [],
  });
  const holding = useQuery({
    queryKey: ["holding", sid],
    enabled: !!sid,
    refetchInterval: 3000,
    queryFn: async () => (await supabase.from("holdings").select("*").eq("stock_id", sid!).maybeSingle()).data,
  });
  const info = useQuery({
    queryKey: ["info", sid],
    enabled: !!sid && tab === "info",
    refetchInterval: 6000,
    queryFn: async () => (await supabase.rpc("stock_info", { p_stock: sid! })).data as { volume_24h: number; ceo: string | null; ceo_net_worth: number; total_shares: number } | null,
  });

  useEffect(() => {
    const id = setInterval(refreshAccount, 3000);
    return () => clearInterval(id);
  }, [refreshAccount]);

  const candleData = useMemo(
    () => buildCandles((candles.data ?? []) as never, bucket, count, stock?.last_price ?? 1),
    [candles.data, bucket, count, stock?.last_price],
  );
  const firstOpen = candleData[0]?.o ?? stock?.last_price ?? 0;
  const change = stock && firstOpen ? ((stock.last_price - firstOpen) / firstOpen) * 100 : 0;

  function refreshAll() {
    qc.invalidateQueries();
    refreshAccount();
  }

  async function setPrefs(language: string | null, currency: string | null) {
    await supabase.rpc("set_prefs", { p_language: language as string, p_currency: currency as string });
    refreshAccount();
  }

  const filtered = listed.filter((s) => (s.name + s.symbol).toLowerCase().includes(search.toLowerCase()));
  const grouped = filtered.reduce<Record<string, Stock[]>>((acc, s) => ((acc[s.market] ??= []).push(s), acc), {});

  if (!stock) return <div className="p-10 text-muted-foreground">{t("loading")}</div>;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16">
      {/* Top bar */}
      <header className="flex flex-wrap items-center gap-2 border-b py-3">
        <Button variant="outline" size="sm" onClick={() => setPlansOpen(true)} className="border-primary text-primary">
          ★ {account.is_admin ? "PRO+ (Admin)" : t("pro")}
        </Button>
        <div className="num mx-2 hidden text-sm font-bold tracking-widest text-primary sm:block">SISC</div>
        <Button variant="secondary" size="sm" onClick={() => setMarketOpen(true)}>🌐 {t("market")}</Button>
        <WealthRankings currency={cur} userId={account.id} />
        <MarketIndices stocks={stocks.data ?? []} currency={cur} admin={account.is_admin} />
        <WorldNewsButton />
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setMarketOpen(true); }}
          placeholder={t("searchPh")}
          className="h-8 w-44"
        />
        <div className="ml-auto flex items-center gap-2">
          <CompanyPanel account={account} onDone={refreshAll} onListed={(id) => { setStockId(id); setTab("chart"); refreshAll(); }} />
          <span className="num text-sm text-muted-foreground">{t("cash")} <b className="text-foreground">{money(account.cash)}</b></span>
          <span className="text-sm font-semibold">{account.username}</span>
          <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>{t("logout")}</Button>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2 border-b py-2 text-xs">
        {CURRENCIES.map((c) => (
          <button key={c} onClick={() => setPrefs(null, c)}
            className={`num rounded px-2 py-1 ${c === cur ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}>{c}</button>
        ))}
        <select
          value={account.language ?? "ko"}
          onChange={(e) => setPrefs(e.target.value, null)}
          className="ml-auto rounded border bg-card px-2 py-1"
        >
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        <span className="flex items-center gap-1 text-muted-foreground"><span className="h-2 w-2 animate-pulse rounded-full bg-up" />{t("aiTraders")} ×{aiStatus.data?.active_count ?? "…"}</span>
      </div>

      {/* Stock header */}
      <section className="flex flex-wrap items-end gap-4 py-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-lg border bg-card text-sm font-bold text-primary">
          {stock.logo_url ? <img src={stock.logo_url} alt="" className="h-full w-full rounded-lg object-cover" /> : stock.symbol.slice(0, 2)}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">{MARKET_LABEL[stock.market] ?? stock.market} {stock.delisted && `· ${t("delisted")}`}</div>
          <h1 className="text-2xl font-bold">{stock.name} <span className="num text-sm text-muted-foreground">{stock.symbol}</span></h1>
        </div>
        <div className="ml-auto text-right">
          <div className={`num text-3xl font-bold ${change >= 0 ? "text-up" : "text-down"}`}>{money(stock.last_price)}</div>
          <div className={`num text-sm ${change >= 0 ? "text-up" : "text-down"}`}>{change >= 0 ? "▲" : "▼"} {change.toFixed(2)}%</div>
        </div>
      </section>

      {/* Tabs */}
      <nav className="flex gap-1 border-b">
        {(["chart", "book", "news", "info", ...(account.is_admin ? ["admin"] : [])] as const).map((k) => (
          <button key={k} onClick={() => setTab(k as typeof tab)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === k ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {t(k === "book" ? "orderbook" : (k as "chart"))}
          </button>
        ))}
      </nav>

      <div className="mt-4 rounded-xl border bg-card p-4">
        {tab === "chart" && (
          <>
            <CandleChart candles={candleData} format={money} />
            <div className="mt-2 flex gap-2">
              {(["3h", "1d"] as const).map((r) => (
                <Button key={r} size="sm" variant={range === r ? "default" : "secondary"} onClick={() => setRange(r)}>
                  {t(r === "3h" ? "range3h" : "range1d")}
                </Button>
              ))}
              <span className="ml-auto self-center text-xs text-muted-foreground">
                {range === "3h" ? "30 × 6m" : "10 × 1d"}
              </span>
            </div>
          </>
        )}
        {tab === "book" && <OrderBook rows={(book.data ?? []) as never} money={money} last={stock.last_price} />}
        {tab === "news" && <WorldNewsFeed />}
        {tab === "info" && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label={t("volume24h")} value={money(Number(info.data?.volume_24h ?? 0))} />
            <Stat label={`${t("ceoWorth")}${info.data?.ceo ? ` (${info.data.ceo})` : ""}`} value={money(Number(info.data?.ceo_net_worth ?? 0))} />
            <Stat label={t("totalShares")} value={fmtNum(Number(info.data?.total_shares ?? stock.total_shares))} />
          </div>
        )}
        {tab === "admin" && account.is_admin && <AdminPanel stock={stock} stocks={stocks.data ?? []} onDone={refreshAll} />}
      </div>

      {/* My open orders */}
      <section className="mt-6 rounded-xl border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold text-muted-foreground">{t("myOrders")}</h2>
        {(myOrders.data ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
        ) : (
          <ul className="divide-y">
            {(myOrders.data ?? []).map((o) => (
              <li key={o.id} className="flex items-center gap-4 py-2 text-sm">
                <span className={`w-12 font-semibold ${o.side === "buy" ? "text-up" : "text-down"}`}>{o.side === "buy" ? t("buy") : t("sell")}</span>
                <span className="num">{money(Number(o.price))}</span>
                <span className="num text-muted-foreground">{fmtNum(o.remaining)} / {fmtNum(o.qty)}</span>
                <Button size="sm" variant="outline" className="ml-auto"
                  onClick={async () => { await supabase.rpc("cancel_order", { p_order: o.id }); refreshAll(); }}>
                  {t("cancel")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Buy / Sell */}
      <section className="mt-6 grid gap-4 md:grid-cols-2">
        <OrderForm side="buy" stock={stock} money={money} cur={cur} onDone={refreshAll} cash={account.cash} />
        <OrderForm side="sell" stock={stock} money={money} cur={cur} onDone={refreshAll} max={holding.data?.qty ?? 0} />
      </section>

      {/* Position */}
      <section className="mt-6 rounded-xl border bg-card p-4">
        <h2 className="mb-3 text-sm font-semibold text-muted-foreground">{t("position")}</h2>
        {holding.data && holding.data.qty > 0 ? (() => {
          const qty = holding.data.qty, avg = Number(holding.data.avg_cost);
          const total = qty * stock.last_price;
          const pnl = avg ? ((stock.last_price - avg) / avg) * 100 : 0;
          const profit = positionProfit(stock.last_price, avg, qty);
          return (
            <div className="grid gap-4 sm:grid-cols-4">
              <Stat label={t("avgCost")} value={money(avg)} />
              <Stat label={t("shares")} value={fmtNum(qty)} />
              <Stat label={t("totalValue")} value={money(total)} />
              <Stat label={t("pnl")} value={`${pnl >= 0 ? "+" : ""}${pnl.toFixed(2)}% · ${profit >= 0 ? "+" : "-"}${money(Math.abs(profit))}`} tone={pnl >= 0 ? "up" : "down"} />
            </div>
          );
        })() : <p className="text-sm text-muted-foreground">{t("noPosition")}</p>}
      </section>

      {/* Market dialog */}
      <Dialog open={marketOpen} onOpenChange={setMarketOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>🌐 {t("market")}</DialogTitle></DialogHeader>
          <Input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("searchPh")} />
          <div className="max-h-96 space-y-4 overflow-y-auto">
            {Object.entries(grouped).map(([m, list]) => (
              <div key={m}>
                <div className="mb-1 text-xs font-semibold tracking-wider text-primary">{MARKET_LABEL[m] ?? `${m} Major`}</div>
                {list.map((s) => (
                  <button key={s.id} onClick={() => { setStockId(s.id); setMarketOpen(false); setSearch(""); }}
                    className="flex w-full items-center justify-between rounded px-2 py-2 text-left hover:bg-accent">
                    <span className="flex min-w-0 items-center gap-2 font-semibold">{s.logo_url && <img src={s.logo_url} alt="" className="size-7 rounded object-cover" />}<span className="break-all">{s.name} <span className="num text-xs text-muted-foreground">{s.symbol.slice(0, 9)}</span></span></span>
                    <span className="num">{money(s.last_price)}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Plans dialog */}
      <Dialog open={plansOpen} onOpenChange={setPlansOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("plansTitle")}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg border p-4">
              <div className="flex justify-between font-bold"><span>PRO</span><span className="num">₩3,000{t("perMonth")}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{t("proDesc")}</p>
            </div>
            <div className="rounded-lg border border-primary p-4">
              <div className="flex justify-between font-bold text-primary"><span>PRO+</span><span className="num">₩15,000{t("perMonth")}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{t("proPlusDesc")}</p>
            </div>
            <p className="text-center text-sm text-muted-foreground">{t("comingSoon")}</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <div className="rounded-lg bg-muted p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`num mt-1 text-lg font-bold ${tone === "up" ? "text-up" : tone === "down" ? "text-down" : ""}`}>{value}</div>
    </div>
  );
}

function OrderBook({ rows, money, last }: { rows: { side: string; price: number; qty: number }[]; money: (n: number) => string; last: number }) {
  const t = useT();
  const asks = rows.filter((r) => r.side === "sell").sort((a, b) => Number(b.price) - Number(a.price));
  const bids = rows.filter((r) => r.side === "buy").sort((a, b) => Number(b.price) - Number(a.price));
  const maxQ = Math.max(1, ...rows.map((r) => Number(r.qty)));
  const Row = ({ r, tone }: { r: { price: number; qty: number }; tone: "up" | "down" }) => (
    <div className="relative flex justify-between px-3 py-1 text-sm">
      <div className={`absolute inset-y-0 right-0 ${tone === "down" ? "bg-down/15" : "bg-up/15"}`} style={{ width: `${(Number(r.qty) / maxQ) * 100}%` }} />
      <span className={`num relative ${tone === "down" ? "text-down" : "text-up"}`}>{money(Number(r.price))}</span>
      <span className="num relative">{fmtNum(Number(r.qty))}</span>
    </div>
  );
  return (
    <div className="mx-auto max-w-md">
      <div className="mb-1 flex justify-between px-3 text-xs text-muted-foreground"><span>{t("price")}</span><span>{t("qty")}</span></div>
      <div className="text-xs text-muted-foreground">{t("asks")}</div>
      {asks.length ? asks.map((r) => <Row key={"a" + r.price} r={r} tone="down" />) : <p className="px-3 py-2 text-sm text-muted-foreground">{t("empty")}</p>}
      <div className="num my-2 border-y py-2 text-center text-lg font-bold text-primary">{money(last)}</div>
      <div className="text-xs text-muted-foreground">{t("bids")}</div>
      {bids.length ? bids.map((r) => <Row key={"b" + r.price} r={r} tone="up" />) : <p className="px-3 py-2 text-sm text-muted-foreground">{t("empty")}</p>}
    </div>
  );
}

function OrderForm({ side, stock, money, cur, onDone, max, cash }: {
  side: "buy" | "sell"; stock: Stock; money: (n: number) => string; cur: Currency; onDone: () => void; max?: number; cash?: number;
}) {
  const t = useT();
  const [mode, setMode] = useState<"market" | "limit">("market");
  const [price, setPrice] = useState("");
  const [qty, setQty] = useState("");
  const [busy, setBusy] = useState(false);
  const q = Math.floor(Number(qty));
  const RATE = { USD: 1, KRW: 1380, JPY: 150, EUR: 0.92 }[cur];

  async function submit() {
    if (!q || q <= 0) return;
    const p = mode === "limit" ? Number(price) / RATE : null;
    if (mode === "limit" && (!p || p <= 0)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("place_order", {
      p_stock: stock.id, p_side: side, p_type: mode, p_price: p as number, p_qty: q,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      const r = data as { filled: number; resting: number };
      toast.success(`${t("orderDone")} · ${fmtNum(r.filled)} filled${r.resting ? ` · ${fmtNum(r.resting)} resting` : ""}`);
      setQty("");
      onDone();
    }
  }

  return (
    <div className={`rounded-xl border bg-card p-4 ${side === "buy" ? "border-up/40" : "border-down/40"}`}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className={`font-bold ${side === "buy" ? "text-up" : "text-down"}`}>{side === "buy" ? t("buy") : t("sell")}</h2>
        <div className="ml-auto flex rounded-md bg-muted p-0.5 text-xs">
          {(["market", "limit"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)}
              className={`rounded px-3 py-1 ${mode === m ? "bg-background font-semibold" : "text-muted-foreground"}`}>
              {m === "market" ? (side === "buy" ? t("marketBuy") : t("marketSell")) : t("limit")}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        {mode === "limit" && (
          <Input type="number" step="any" placeholder={`${t("price")} (${cur})`} value={price} onChange={(e) => setPrice(e.target.value)} />
        )}
        <div className="flex gap-2">
          <Input type="number" min={1} step={1} placeholder={t("qty")} value={qty} onChange={(e) => setQty(e.target.value)} />
          {([0.5, 1] as const).map((fraction) => (
            <Button key={fraction} type="button" size="sm" variant="outline" className="h-9 shrink-0" onClick={() => {
              const unitPrice = mode === "limit" && Number(price) > 0 ? Number(price) / RATE : stock.last_price;
              const n = quickQuantity(side, fraction, { cash: cash ?? 0, price: unitPrice, held: max ?? 0 });
              setQty(n > 0 ? String(n) : "");
            }}>{t(fraction === 1 ? "all" : "half")}</Button>
          ))}
        </div>
        {side === "sell" && <div className="text-xs text-muted-foreground">{t("shares")}: <span className="num">{fmtNum(max ?? 0)}</span></div>}
        {q > 0 && (
          <div className="num text-xs text-muted-foreground">
            ≈ {money(q * (mode === "limit" && price ? Number(price) / RATE : stock.last_price))}
          </div>
        )}
        <Button variant={side === "buy" ? "up" : "down"} className="w-full" disabled={busy || stock.delisted} onClick={submit}>
          {side === "buy" ? t("buy") : t("sell")}
        </Button>
      </div>
    </div>
  );
}

function AdminPanel({ stock, stocks, onDone }: { stock: Stock; stocks: Stock[]; onDone: () => void }) {
  const t = useT();
  const news = useQuery({
    queryKey: ["adminNews"],
    queryFn: async () => (await supabase.from("news").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [],
  });
  return (
    <div className="space-y-6">
      <AiControls onDone={onDone} />
      <AdminIssueStock onDone={onDone} />
      <AdminIssueMore stock={stock} onDone={onDone} />
      <WorldNewsPublisher stocks={stocks} onDone={onDone} />
      <ul className="divide-y">
        {(news.data ?? []).map((n) => (
          <li key={n.id} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{n.title}</span>
            <Button size="sm" variant="outline" onClick={async () => {
              const { data, error } = await supabase.from("news").delete().eq("id", n.id).select("id");
              if (error || !data?.length) { toast.error(error?.message ?? t("actionFailed")); return; }
              await news.refetch(); onDone();
            }}>{t("delete")}</Button>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3 border-t pt-4">
        <span className="text-sm">{stock.symbol}: {stock.delisted ? t("delisted") : t("listed")}</span>
        <Button variant="destructive" size="sm" onClick={async () => {
          const { error } = await supabase.rpc("admin_set_delisted", { p_stock: stock.id, p_delisted: !stock.delisted });
          if (error) toast.error(error.message); else onDone();
        }}>{stock.delisted ? t("relist") : t("delist")}</Button>
      </div>
    </div>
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
    const { error } = await supabase.rpc("admin_issue_more_shares", { p_stock: stock.id, p_shares: n });
    setBusy(false);
    if (error) { toast.error(t("actionFailed")); return; }
    toast.success(`${t("issueMoreDone")} · ${fmtNum(n)}`);
    setShares(""); onDone();
  }
  return (
    <div className="space-y-2 rounded-lg border p-4">
      <h3 className="font-semibold">{t("issueMore")} · {stock.name}</h3>
      <div className="text-xs text-muted-foreground">{t("totalShares")}: <span className="num">{fmtNum(stock.total_shares)}</span></div>
      <div className="flex gap-2">
        <Input type="number" min={1} step={1} placeholder={t("issueShares")} value={shares} onChange={(e) => setShares(e.target.value)} disabled={busy || stock.delisted} />
        <Button onClick={issue} disabled={busy || stock.delisted || !(Number(shares) >= 1)}>{t("issueMore")}</Button>
      </div>
    </div>
  );
}

export type { Lang };
