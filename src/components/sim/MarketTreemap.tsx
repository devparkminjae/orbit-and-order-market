import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";
import { marketTiles, type MarketMetric, type MarketShareStock } from "@/lib/market-rules";

export function MarketTreemap({ stocks, metrics, onSelect }: { stocks: MarketShareStock[]; metrics: MarketMetric[]; onSelect: (id: string) => void }) {
  const t = useT();
  const [selected, setSelected] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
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
  const selectedIds = selected ?? stocks.map(stock => stock.id);
  const tiles = marketTiles(stocks.filter(stock => selectedIds.includes(stock.id)), size.width, size.height);
  const changes = new Map(metrics.map(row => [row.stock_id, row.change_pct]));
  return <div className="py-4">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">{t("marketShare")}</h2>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>{t("chooseStocks")}</Button>
    </div>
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
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-lg"><DialogHeader><DialogTitle>{t("chooseStocks")}</DialogTitle></DialogHeader>
        <div className="flex gap-2"><Button variant="secondary" size="sm" onClick={() => setSelected(null)}>{t("all")}</Button><Button variant="ghost" size="sm" onClick={() => setSelected([])}>{t("clearSelection")}</Button></div>
        <div className="max-h-[50vh] divide-y overflow-y-auto">{stocks.map(stock => <label key={stock.id} className="flex cursor-pointer items-center gap-3 py-3 text-sm"><Checkbox checked={selectedIds.includes(stock.id)} onCheckedChange={checked => setSelected(checked === true ? [...selectedIds.filter(id => id !== stock.id), stock.id] : selectedIds.filter(id => id !== stock.id))} /><span className="break-all">{stock.name}</span></label>)}</div>
        <Button onClick={() => setOpen(false)}>{t("aiApply")}</Button>
      </DialogContent>
    </Dialog>
  </div>;
}