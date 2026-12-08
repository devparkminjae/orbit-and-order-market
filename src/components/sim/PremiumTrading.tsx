import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Coins, TrendingUp, ArrowRightLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { usePremiumStatus } from '@/hooks/use-premium-status';
import { closeLeveragedPosition, openLeveragedPosition } from '@/lib/premium.functions';
import { PLAN_BENEFITS, liquidationPrice } from '@/lib/premium-rules';
import { fmtMoney, RATES, type Currency } from '@/lib/money';
import { useT } from '@/lib/i18n';

export function DividendHistory({ userId, currency }: { userId: string; currency: Currency }) {
  const t=useT(); const [open,setOpen]=useState(false); const premium=usePremiumStatus(userId);
  return <><Button variant="outline" size="sm" onClick={() => setOpen(true)}><Coins className="size-4" />{t('dividends')}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{t('dividends')}</DialogTitle><DialogDescription>{t('dailyDividendTiming')}</DialogDescription></DialogHeader>
      <div className="border-y py-5"><p className="text-sm text-muted-foreground">{t('dividendTotal')}</p><strong className="num mt-2 block text-2xl text-primary">{fmtMoney(premium.data?.dividend_total ?? 0,currency)}</strong></div>
      {premium.isError ? <p role="alert">{t('actionFailed')}</p> : !premium.data?.dividends.length ? <p className="py-4 text-sm text-muted-foreground">{t('noDividends')}</p> : <ul className="divide-y">{premium.data.dividends.map(row => <li key={row.dividend_date} className="py-3 text-sm"><div className="flex justify-between gap-3"><span>{row.dividend_date} · {row.rate*100}%</span><strong className="num text-primary">+{fmtMoney(row.amount,currency)}</strong></div><p className="mt-1 text-xs text-muted-foreground">{t('dividendBasis')} · {fmtMoney(row.stock_value,currency)}</p></li>)}</ul>}
    </DialogContent></Dialog></>;
}

export function LeveragePanel({ userId, stock, currency, cash, onDone, onPlans }: { userId: string; stock: { id: string; name: string; last_price: number; delisted: boolean }; currency: Currency; cash: number; onDone: () => void; onPlans: () => void }) {
  const t=useT(); const qc=useQueryClient(); const premium=usePremiumStatus(userId);
  const [input,setInput]=useState(''); const [multiplier,setMultiplier]=useState<2|3|5|10|-1>(2); const [busy,setBusy]=useState(false);
  const openPosition=useServerFn(openLeveragedPosition); const closePosition=useServerFn(closeLeveragedPosition);
  const plan=premium.data?.plan ?? 'free'; const allowed: readonly number[]=PLAN_BENEFITS[plan].multipliers;
  const margin=Math.round(Number(input)/RATES[currency]*10000)/10000;
  const positions=premium.data?.positions.filter(p => p.stock_id === stock.id) ?? [];
  const money=(n:number) => fmtMoney(n,currency);
  const done=async () => { await qc.invalidateQueries({ queryKey: ['premiumStatus',userId] }); await qc.invalidateQueries({ queryKey: ['wealthRankings'] }); onDone(); };
  async function open() {
    if (busy || !allowed.includes(multiplier) || !Number.isFinite(margin) || margin<.01 || margin>cash) return;
    setBusy(true);
    try { await openPosition({ data: { stock: stock.id,margin,multiplier } }); setInput(''); toast.success(t('positionOpened')); await done(); }
    catch { toast.error(t('actionFailed')); } finally { setBusy(false); }
  }
  async function close(id: string) {
    if (busy) return; setBusy(true);
    try { await closePosition({ data: { position:id } }); toast.success(t('positionClosed')); await done(); }
    catch { toast.error(t('actionFailed')); } finally { setBusy(false); }
  }
  return <section className="bg-background px-6 py-6 lg:px-8"><h3 className="mb-4 flex items-center gap-2 font-semibold"><TrendingUp className="size-4 text-primary" />{t('leverage')}</h3>
    {premium.isPending ? <p className="text-sm text-muted-foreground">{t('loading')}</p> : premium.isError ? <p role="alert" className="text-sm text-destructive">{t('actionFailed')}</p> : plan === 'free' ? <Button variant="outline" className="w-full" onClick={onPlans}>{t('premiumRequired')}</Button> : <form className="space-y-3" onSubmit={e => { e.preventDefault(); void open(); }}>
      <div role="group" aria-label={t('multiplier')} className="grid grid-cols-5 gap-1">{([2,3,5,10,-1] as const).map(value => <Button key={value} type="button" size="sm" variant={multiplier === value ? 'default' : 'outline'} disabled={busy || !allowed.includes(value)} aria-pressed={multiplier === value} onClick={() => setMultiplier(value)}>{value === -1 ? '−1×' : `${value}×`}</Button>)}</div>
      <label className="block space-y-1 text-sm"><span>{t('investment')} ({currency})</span><Input aria-label={`${t('investment')} (${currency})`} type="number" inputMode="decimal" min={.01*RATES[currency]} step="any" required value={input} disabled={busy || stock.delisted} onChange={e => setInput(e.target.value)} /></label>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{t('cash')} · {money(cash)}</span><span>{t('liquidationPrice')} · {money(liquidationPrice(stock.last_price,multiplier))}</span></div>
      <Button className="w-full" disabled={busy || stock.delisted || !allowed.includes(multiplier) || !Number.isFinite(margin) || margin<.01 || margin>cash}><ArrowRightLeft className="size-4" />{busy ? t('loading') : t('openPosition')}</Button>
      <p className="text-xs leading-5 text-muted-foreground">{t('virtualMarginRisk')}</p>
    </form>}
    {positions.length>0 && <ul className="mt-5 divide-y border-t">{positions.map(position => <li key={position.id} className="py-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="num">{position.multiplier}× · {money(position.margin)}</strong><strong className={`num ${position.value>=position.margin ? 'text-up' : 'text-down'}`}>{money(position.value)}</strong></div><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{t('avgCost')} · {money(position.entry_price)}</span>{position.state === 'open' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void close(position.id)}>{t('closePosition')}</Button> : <span className="text-xs text-muted-foreground">{t(position.state === 'liquidated' ? 'liquidated' : 'closedPosition')}</span>}</div></li>)}</ul>}
  </section>;
}