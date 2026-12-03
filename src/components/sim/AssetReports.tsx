import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LineChart } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";
import { RATES, fmtMoney, type Currency } from "@/lib/money";
import { useSpectator } from '@/lib/spectator';
import { readSpectatorMarket } from '@/lib/spectator.functions';
import { useServerFn } from '@tanstack/react-start';
import { ASSET_QUARTERS, assetChangePct, recentQuarters, validAssets } from "@/lib/asset-report-rules";

const W = 640, H = 220, PAD_X = 44, TOP = 30, BOTTOM = 34;

export function AssetReports({ stockId, stockName, currency, admin, onDone }: { stockId: string; stockName: string; currency: Currency; admin: boolean; onDone: () => void }) {
  const t = useT(); const qc = useQueryClient();
  const spectator = useSpectator();
  const publicRead = useServerFn(readSpectatorMarket);
  const [open, setOpen] = useState(false); const [amount, setAmount] = useState(""); const [busy, setBusy] = useState(false);
  const reports = useQuery({ queryKey: ["assetReports", stockId], queryFn: async () => {
    if (spectator) return await publicRead({ data: { kind: "reports", stock: stockId } }) as unknown as { quarter: number; assets: number }[];
    const { data, error } = await supabase.from("stock_asset_reports").select("quarter,assets").eq("stock_id", stockId).order("quarter", { ascending: false }).limit(ASSET_QUARTERS + 1);
    if (error) throw error;
    return (data ?? []).map((r) => ({ quarter: r.quarter, assets: Number(r.assets) }));
  } });
  const all = [...(reports.data ?? [])].sort((a, b) => a.quarter - b.quarter);
  const rows = recentQuarters(all);
  const latest = rows[rows.length - 1]; const before = all[all.length - 2];
  const change = latest ? assetChangePct(before?.assets, latest.assets) : null;
  const usd = Number(amount) / RATES[currency];
  const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n * RATES[currency]);
  const max = Math.max(...rows.map((r) => r.assets), 0); const min = Math.min(...rows.map((r) => r.assets), max);
  const span = max - min || 1;
  const points = rows.map((r, i) => ({
    ...r,
    x: rows.length === 1 ? W / 2 : PAD_X + (i * (W - PAD_X * 2)) / (rows.length - 1),
    y: TOP + (1 - (r.assets - min) / span) * (H - TOP - BOTTOM),
  }));

  async function announce() {
    if (amount.trim() === "" || !validAssets(usd)) { toast.error(t("actionFailed")); return; }
    setBusy(true);
    try {
      const { error } = await supabase.rpc("announce_stock_assets", { p_stock: stockId, p_assets: usd });
      if (error) throw error;
      await Promise.all([qc.invalidateQueries({ queryKey: ["assetReports", stockId] }), qc.invalidateQueries({ queryKey: ["worldNews"] })]);
      toast.success(t("assetAnnounced")); setAmount(""); setOpen(false); onDone();
    } catch { toast.error(t("actionFailed")); } finally { setBusy(false); }
  }

  return <section className="mt-4 border-t pt-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <div className="min-w-0">
        <h3 className="truncate font-semibold">{t("companyAssets")} <span className="text-xs font-normal text-muted-foreground">· {t("recent8Quarters")}</span></h3>
        {latest && <div className="num mt-1 text-sm">{fmtMoney(latest.assets, currency)}{change != null && <span className={`ml-2 ${change >= 0 ? "text-up" : "text-down"}`}>{change >= 0 ? "+" : ""}{change.toFixed(2)}%</span>}</div>}
      </div>
      {admin && <Button size="sm" variant="outline" className="shrink-0" onClick={() => setOpen(true)}><LineChart className="size-4" />{t("assetChartCreate")}</Button>}
    </div>
    {reports.error ? <p className="py-4 text-sm text-destructive">{t("actionFailed")}</p> : !rows.length ? <p className="py-6 text-center text-sm text-muted-foreground">{t("noAssetReports")}</p> :
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full text-primary" role="img" aria-label={`${stockName} ${t("companyAssets")}`}>
        <line x1={PAD_X / 2} x2={W - PAD_X / 2} y1={H - BOTTOM + 8} y2={H - BOTTOM + 8} className="stroke-border" strokeWidth={1} />
        {points.length > 1 && <polyline fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" points={points.map((p) => `${p.x},${p.y}`).join(" ")} />}
        {points.map((p) => <g key={p.quarter}>
          <circle cx={p.x} cy={p.y} r={4} fill="currentColor"><title>{`Q${p.quarter} · ${fmtMoney(p.assets, currency)}`}</title></circle>
          <text x={p.x} y={p.y - 10} textAnchor="middle" className="num fill-foreground" fontSize={12}>{compact(p.assets)}</text>
          <text x={p.x} y={H - 8} textAnchor="middle" className="fill-muted-foreground" fontSize={12}>Q{p.quarter}</text>
        </g>)}
      </svg>}
    {admin && <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>{stockName} · {t("assetChartCreate")}</DialogTitle></DialogHeader>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void announce(); }}>
        <label className="block space-y-1 text-sm">{t("assetAmount")} ({currency})<Input aria-label={t("assetAmount")} type="number" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={busy} required /></label>
        <Button type="submit" disabled={busy || amount.trim() === "" || !validAssets(usd)}>{busy ? t("loading") : t("announce")}</Button>
      </form>
    </DialogContent></Dialog>}
  </section>;
}
