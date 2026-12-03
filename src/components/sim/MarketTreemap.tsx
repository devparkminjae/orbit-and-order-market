import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useT } from "@/lib/i18n";
import { marketTiles, type MarketMetric, type MarketShareStock } from "@/lib/market-rules";
import { useSpectator } from '@/lib/spectator';
import { canSaveTreemap } from "@/lib/treemap-rules";

export function MarketTreemap({ stocks, metrics, onSelect, admin }: { stocks: MarketShareStock[]; metrics: MarketMetric[]; onSelect: (id: string) => void; admin: boolean }) {
  const t = useT();
  const spectator = useSpectator();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const saved = useQuery({
    queryKey: ["marketTreemaps"], refetchInterval: 6000,
    initialData: spectator?.treemaps,
    queryFn: async () => {
      if (spectator) return spectator.treemaps;
      const { data, error } = await supabase.rpc("shared_market_treemaps");
      if (error) throw error;
      return data ?? [];
    },
  });
  const active = saved.data?.find(map => map.id === activeId);
  function edit(create: boolean) {
    if (!admin) return;
    setEditingId(create ? null : active?.id ?? null);
    setName(create ? "" : active?.name ?? "");
    setSelected(create ? [] : (active?.stock_ids ?? []).filter(id => stocks.some(stock => stock.id === id)));
    setOpen(true);
  }
  async function save() {
    if (!canSaveTreemap(admin, name, selected) || busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("save_market_treemap", { p_name: name.trim(), p_stocks: selected, ...(editingId ? { p_id: editingId } : {}) });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["marketTreemaps"] });
      if (data) setActiveId(data);
      setOpen(false);
      toast.success(t("treemapSaved"));
    } catch { toast.error(t("actionFailed")); } finally { setBusy(false); }
  }
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1000, height: 560 });
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => {
      const bounds = entries[0]?.contentRect;
      if (bounds && bounds.width > 0 && bounds.height > 0) setSize({ width: bounds.width, height: bounds.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const selectedIds = active?.stock_ids ?? stocks.map(stock => stock.id);
  const tiles = marketTiles(stocks.filter(stock => selectedIds.includes(stock.id)), size.width, size.height);
  const changes = new Map(metrics.map(row => [row.stock_id, row.change_pct]));
  return <div className="py-4">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{t("marketShare")}</h2>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <select aria-label={t("treemap")} value={activeId} onChange={event => setActiveId(event.target.value)} className="h-9 max-w-full rounded-md border bg-background px-3 text-sm">
          <option value="">{t("all")}</option>
          {(saved.data ?? []).map(map => <option key={map.id} value={map.id}>{map.name}</option>)}
        </select>
        {admin && <>
          {active && <Button size="sm" variant="outline" onClick={() => edit(false)}><Pencil className="size-4" />{t("chooseStocks")}</Button>}
          <Button size="sm" variant="outline" onClick={() => edit(true)}><Plus className="size-4" />{t("createTreemap")}</Button>
        </>}
      </div>
    </div>
    {saved.isError && <p role="alert" className="mb-3 text-sm text-destructive">{t("actionFailed")}<Button size="sm" variant="ghost" onClick={() => saved.refetch()}>{t("retry")}</Button></p>}
    <div ref={container} className="relative h-[520px] w-full overflow-hidden border sm:h-[560px]" aria-label={t("marketShare")}>
      {!tiles.length && <p className="p-6 text-muted-foreground">{t("empty")}</p>}
      {tiles.map(tile => {
        const change = changes.get(tile.stock.id) ?? 0;
        const showName = tile.width >= 75 && tile.height >= 48;
        const showPercent = tile.width >= 40 && tile.height >= 24;
        return <Button asChild key={tile.stock.id} variant={change > 0 ? "up" : change < 0 ? "down" : "secondary"}
          className="absolute block overflow-hidden rounded-none border border-background p-1 shadow-none"
          style={{ left: tile.x, top: tile.y, width: tile.width, height: tile.height }}>
          <Link to="/" search={{ view: "trade", stock: tile.stock.id }} onClick={() => onSelect(tile.stock.id)} title={`${tile.stock.name} · ${tile.share.toFixed(2)}%`} aria-label={`${tile.stock.name} ${tile.share.toFixed(2)}%`}>
            <span className="flex h-full min-w-0 flex-col items-center justify-center gap-1 overflow-hidden">
              {showName && <span className="line-clamp-2 max-w-full whitespace-normal break-all text-center text-sm font-semibold">{tile.stock.name}</span>}
              {showPercent && <span className="num text-xs font-bold sm:text-sm">{tile.share.toFixed(2)}%</span>}
            </span>
          </Link>
        </Button>;
      })}
    </div>
    <Dialog open={open && admin} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{t(editingId ? "chooseStocks" : "createTreemap")}</DialogTitle></DialogHeader>
        <label className="space-y-1 text-sm"><span>{t("treemapName")}</span><Input value={name} onChange={event => setName(event.target.value)} maxLength={40} disabled={busy} /></label>
        <div className="flex gap-2"><Button disabled={busy} variant="secondary" size="sm" onClick={() => setSelected(stocks.map(stock => stock.id))}>{t("all")}</Button><Button disabled={busy} variant="ghost" size="sm" onClick={() => setSelected([])}>{t("clearSelection")}</Button></div>
        <div className="max-h-[50vh] divide-y overflow-y-auto">{stocks.map(stock => <label key={stock.id} className="flex cursor-pointer items-center gap-3 py-3 text-sm"><Checkbox disabled={busy} checked={selected.includes(stock.id)} onCheckedChange={checked => setSelected(ids => checked === true ? [...ids.filter(id => id !== stock.id), stock.id] : ids.filter(id => id !== stock.id))} /><span className="break-all">{stock.name}</span></label>)}</div>
        <Button disabled={busy || !canSaveTreemap(admin, name, selected)} onClick={save}><Save className="size-4" />{t("saveTreemap")}</Button>
      </DialogContent>
    </Dialog>
  </div>;
}