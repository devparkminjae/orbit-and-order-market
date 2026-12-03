import { useMemo, useState } from "react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartNoAxesCombined, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";
import { fmtMoney, type Currency } from "@/lib/money";
import { indexValue, canTradeInstrument, sumCandles } from "@/lib/index-rules";
import { useSpectator, type SpectatorCandle } from '@/lib/spectator';
import { readSpectatorMarket } from '@/lib/spectator.functions';
import { useServerFn } from '@tanstack/react-start';
import { CandleChart, buildCandles } from "./CandleChart";

type ComponentStock = { id: string; name: string; last_price: number; delisted: boolean };
export function MarketIndices({ stocks, currency, admin }: { stocks: ComponentStock[]; currency: Currency; admin: boolean }) {
  const t = useT();
  const spectator = useSpectator();
  const qc = useQueryClient();
  const [open,setOpen] = useState(false);
  const [creating,setCreating] = useState(false);
  const [name,setName] = useState("");
  const [selected,setSelected] = useState<string[]>([]);
  const [busy,setBusy] = useState(false);
  const indices = useQuery({ queryKey:["marketIndices"],enabled:open,queryFn:async()=>{
    if (spectator) return spectator.indices;
    const {data,error}=await supabase.from("market_indices").select("id,name,market_index_members(stock_id)").order("created_at");
    if(error) throw error;
    return data ?? [];
  }});
  async function create() {
    setBusy(true);
    try {
      const {error}=await supabase.rpc("create_market_index",{p_name:name.trim(),p_stocks:selected});
      if(error) throw error;
      await qc.invalidateQueries({queryKey:["marketIndices"]});
      setCreating(false); setName(""); setSelected([]); toast.success(t("indexDone"));
    } catch {toast.error(t("actionFailed"));} finally {setBusy(false);}
  }
  const chosen=stocks.filter(s=>selected.includes(s.id));
  return <>
    <Button variant="secondary" size="sm" onClick={()=>setOpen(true)}><ChartNoAxesCombined className="size-4" />{t("indices")}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ChartNoAxesCombined className="size-5 text-primary" />{t("indices")}</DialogTitle></DialogHeader>
        <div className="flex items-center justify-between gap-2 border-b pb-3"><span className="text-xs text-muted-foreground">{!canTradeInstrument("index") && t("viewOnly")}</span>{admin && <Button size="sm" variant="outline" onClick={()=>setCreating(!creating)} aria-expanded={creating}><Plus className="size-4" />{t("listIndex")}</Button>}</div>
        {creating && admin ? <div className="space-y-4">
          <label className="block space-y-1 text-sm"><span>{t("indexName")}</span><Input value={name} onChange={e=>setName(e.target.value)} maxLength={40} placeholder={t("indexName")} /></label>
          <fieldset><legend className="mb-2 text-sm font-medium">{t("chooseStocks")}</legend><div className="max-h-[35vh] overflow-auto divide-y">{stocks.filter(s=>!s.delisted).map(s=><label key={s.id} className="flex cursor-pointer items-center gap-3 py-3"><Checkbox checked={selected.includes(s.id)} onCheckedChange={checked=>setSelected(ids=>checked===true?[...ids,s.id]:ids.filter(id=>id!==s.id))} /><span className="min-w-0 flex-1 break-all text-sm">{s.name}</span><span className="num shrink-0 text-sm">{fmtMoney(s.last_price,currency)}</span></label>)}</div></fieldset>
          <div className="border-t pt-3"><div className="break-all text-sm text-muted-foreground">{chosen.map(s=>s.name).join(" + ") || "—"}</div><div className="num mt-1 text-2xl font-bold text-primary">{fmtMoney(indexValue(chosen.map(s=>s.last_price)),currency)}</div></div>
          <Button className="w-full" disabled={busy || name.trim().length<2 || selected.length===0} onClick={create}>{t("listIndex")}</Button>
        </div> : indices.isPending ? <p className="py-6 text-center text-muted-foreground">{t("loading")}</p> : indices.isError ? <p role="alert" className="text-destructive">{t("actionFailed")}</p> : !indices.data?.length ? <p className="py-6 text-center text-muted-foreground">{t("noIndices")}</p> :
          <div className="divide-y">{indices.data.map(index=>{
            const components=index.market_index_members.map(m=>stocks.find(s=>s.id===m.stock_id)).filter((s):s is ComponentStock=>Boolean(s));
            return <section key={index.id} className="py-4"><h2 className="break-all font-semibold">{index.name}</h2><div className="num mt-1 break-all text-2xl font-bold text-primary">{fmtMoney(indexValue(components.map(s=>s.last_price)),currency)}</div><IndexChart stocks={components} currency={currency} /><div className="mt-2 break-all text-xs text-muted-foreground">{components.map(s=>s.name+(s.delisted?` (${t("delisted")})`:"")).join(" + ")}</div><div className="mt-2 divide-y">{components.map(s=><div key={s.id} className="flex justify-between gap-3 py-1 text-xs"><span className="min-w-0 break-all">{s.name}</span><span className="num shrink-0">{fmtMoney(s.last_price,currency)}</span></div>)}</div></section>;
          })}</div>}
      </DialogContent>
    </Dialog>
  </>;
}
function IndexChart({ stocks, currency }: { stocks: ComponentStock[]; currency: Currency }) {
  const spectator = useSpectator();
  const publicRead = useServerFn(readSpectatorMarket);
  const t = useT();
  const [range, setRange] = useState<"10m" | "1d">("10m");
  const bucket = range === "10m" ? 600 : 86400;
  const count = range === "10m" ? 30 : 10;
  const results = useQueries({ queries: stocks.map((s) => ({
    queryKey: ["candles", s.id, `index-${range}`, "sma-history"],
    refetchInterval: 5000,
    queryFn: async () => {
      if (spectator) return await publicRead({ data: { kind: "candles", stock: s.id, bucket, count: count + 9 } }) as unknown as SpectatorCandle[];
      const { data, error } = await supabase.rpc("candles", { p_stock: s.id, p_bucket: bucket, p_count: count + 9 });
      if (error) throw error;
      return data ?? [];
    },
  })) });
  const ready = results.every((r) => r.data);
  const candles = useMemo(() => !ready ? [] : sumCandles(stocks.map((s, i) => buildCandles((results[i]?.data ?? []) as never, bucket, count + 9, s.last_price))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, ...results.map((r) => r.dataUpdatedAt), bucket, count, stocks]);
  return <div className="mt-3">
    {ready ? <CandleChart candles={candles.slice(-count)} history={candles.slice(0, -count)} format={(n) => fmtMoney(n, currency)} /> : <p className="py-6 text-center text-muted-foreground">{t("loading")}</p>}
    <div className="mt-2 flex gap-2">{(["10m", "1d"] as const).map((r) => <Button key={r} size="sm" variant={range === r ? "default" : "secondary"} onClick={() => setRange(r)}>{t(r === "10m" ? "range10m" : "range1d")}</Button>)}<span className="ml-auto self-center text-xs text-muted-foreground">{range === "10m" ? "30 × 10m" : "10 × 1d"}</span></div>
  </div>;
}
