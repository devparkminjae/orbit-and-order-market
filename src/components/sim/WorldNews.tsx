import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Globe, Crosshair, Languages } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT, LangContext } from "@/lib/i18n";
import { translateNews } from "@/lib/translate.functions";
import { publishWorldNews } from "@/lib/news.functions";
import { useSpectator } from '@/lib/spectator';
import { newsInputSchema, type WorldNewsItem } from "@/lib/news-rules";

export function useWorldNews() {
  const spectator = useSpectator();
  return useQuery({ queryKey: ["worldNews"], initialData: spectator?.news, refetchInterval: 8000, queryFn: async () => {
    if (spectator) return spectator.news;
    const { data, error } = await supabase.rpc("world_news_feed");
    if (error) throw error;
    return data as unknown as WorldNewsItem[];
  } });
}

export function WorldNewsFeed() {
  const t = useT();
  const feed = useWorldNews();
  if (feed.error) return <p className="py-4 text-destructive">{t("actionFailed")}</p>;
  return <ul className="divide-y">{!feed.data?.length && <li className="py-6 text-center text-muted-foreground">{t("noNews")}</li>}
    {feed.data?.map((item) => <li key={item.id} className="grid gap-4 py-4 md:grid-cols-[minmax(0,1fr)_minmax(200px,0.5fr)]">
      <NewsText item={item} />
      {item.impacts.length > 0 && <div className="min-w-0 space-y-2"><div className="text-xs text-muted-foreground">{t("sincePublication")}</div>{item.impacts.map((impact) => <div key={impact.stock_id} className="border-l-2 pl-3"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="break-words font-semibold">{impact.name}</span><span className={`num ${Number(impact.change_pct) >= 0 ? "text-up" : "text-down"}`}>{Number(impact.change_pct) >= 0 ? "+" : ""}{Number(impact.change_pct).toFixed(2)}%</span></div><div className="mt-1 text-xs text-muted-foreground">{t(impact.sentiment === "positive" ? "positiveNews" : impact.sentiment === "negative" ? "negativeNews" : "neutralNews")}{impact.reason && ` · ${impact.reason}`}</div></div>)}</div>}
    </li>)}
  </ul>;
}

function NewsText({ item }: { item: WorldNewsItem }) {
  const spectator = useSpectator();
  const t = useT(); const lang = useContext(LangContext); const translate = useServerFn(translateNews);
  const [translated, setTranslated] = useState<{ title: string; body: string } | null>(null);
  const [showing, setShowing] = useState(false); const [busy, setBusy] = useState(false);
  async function toggle() {
    if (showing) { setShowing(false); return; }
    if (translated) { setShowing(true); return; }
    setBusy(true);
    try { setTranslated(await translate({ data: { title: item.title, body: item.body, lang } })); setShowing(true); }
    catch { toast.error(t("actionFailed")); } finally { setBusy(false); }
  }
  const text = showing && translated ? translated : item;
  return <div className="min-w-0"><div className="flex items-center gap-2 text-xs text-muted-foreground"><span>{new Date(item.created_at).toLocaleString()}</span>{!spectator && <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={toggle} disabled={busy}><Languages className="size-4" />{busy ? t("loading") : t(showing ? "showOriginal" : "translate")}</Button>}</div><h3 className="break-words font-semibold">{text.title}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm">{text.body}</p><div className="mt-2 text-xs text-muted-foreground">{t("newsExpires")} · {new Date(item.expires_at).toLocaleString()}</div></div>;
}

export function WorldNewsButton({stocks,canPublish,onDone}:{stocks:{id:string;name:string;symbol:string;delisted:boolean}[];canPublish:boolean;onDone:()=>void}) {
  const t = useT(); const [open, setOpen] = useState(false);
  return <><Button variant="secondary" size="sm" onClick={() => setOpen(true)}><Globe className="size-4" />{t("worldNews")}</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>{t("worldNews")}</DialogTitle></DialogHeader>{open&&canPublish&&<WorldNewsPublisher stocks={stocks} onDone={onDone} />}{open && <WorldNewsFeed />}</DialogContent></Dialog></>;
}

export function WorldNewsPublisher({ stocks, onDone }: { stocks: { id: string; name: string; symbol: string; delisted: boolean }[]; onDone: () => void }) {
  const t = useT(); const publish = useServerFn(publishWorldNews);
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [selected, setSelected] = useState<string[]>([]); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  async function submit() {
    const parsed = newsInputSchema.safeParse({ title, body, stocks: selected });
    if (!parsed.success) { toast.error(t("actionFailed")); return; }
    setBusy(true);
    try { await publish({ data: parsed.data }); setTitle(""); setBody(""); setSelected([]); toast.success(t("newsPublished")); onDone(); }
    catch (error) { toast.error(error instanceof Error ? error.message : t("actionFailed")); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3"><h3 className="font-semibold">{t("worldNews")}</h3><Input aria-label={t("newsTitle")} placeholder={t("newsTitle")} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} disabled={busy} /><Textarea aria-label={t("newsBody")} placeholder={t("newsBody")} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} disabled={busy} /><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setOpen(true)} disabled={busy}><Crosshair className="size-4" />{t("affectedStocks")} · {selected.length}</Button><Button onClick={submit} disabled={busy || !title.trim() || !body.trim() || !selected.length}>{busy ? t("newsAnalyzing") : t("publish")}</Button></div><div className="flex flex-wrap gap-2 text-xs text-muted-foreground">{stocks.filter((s) => selected.includes(s.id)).map((s) => <span key={s.id}>{s.name}</span>)}</div><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{t("affectedStocks")}</DialogTitle></DialogHeader><div className="max-h-80 overflow-y-auto">{stocks.filter((s) => !s.delisted).map((s) => <label key={s.id} className="flex cursor-pointer items-center gap-3 border-b py-3"><input type="checkbox" checked={selected.includes(s.id)} onChange={(e) => setSelected((ids) => e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))} /><span className="min-w-0 break-words">{s.name} <span className="num text-xs text-muted-foreground">{s.symbol}</span></span></label>)}</div><Button onClick={() => setOpen(false)}>{t("aiApply")}</Button></DialogContent></Dialog></section>;
}