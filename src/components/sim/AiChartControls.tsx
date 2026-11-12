import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUp, ArrowDown, Square, Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useT } from '@/lib/i18n';
import { RATES, fmtMoney, type Currency } from '@/lib/money';
import { validAiReference, type AiDirection } from '@/lib/ai-stock-control-rules';

export function AiChartControls({ stockId, currency, disabled }: { stockId: string; currency: Currency; disabled: boolean }) {
  const t = useT();
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const settings = useQuery({
    queryKey: ['aiStockControl', stockId], refetchInterval: 5000,
    queryFn: async () => {
      const { data, error } = await supabase.from('ai_stock_controls').select('direction,reference_price').eq('stock_id', stockId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const reference = settings.data?.reference_price == null ? null : Number(settings.data.reference_price);
  const direction = settings.data?.direction as AiDirection | undefined;
  useEffect(() => {
    setPrice(reference === null ? '' : String(Number((reference * RATES[currency]).toFixed(4))));
  }, [reference, currency]);

  async function save(nextDirection: AiDirection, nextReference: number | null) {
    setBusy(true);
    try {
      const { error } = await supabase.rpc('admin_set_ai_stock_control', {
        p_stock: stockId, p_direction: nextDirection as string, p_reference: nextReference as number,
      });
      if (error) throw error;
      await settings.refetch();
      toast.success(t('aiDone'));
    } catch { toast.error(t('actionFailed')); }
    finally { setBusy(false); }
  }

  const blocked = busy || disabled || settings.isPending || settings.isError;
  const inputPrice = Number(price) / RATES[currency];
  const commands = [
    { label: t('aiPriceUp'), icon: ArrowUp, side: 'buy' as AiDirection, tone: 'text-up' },
    { label: t('aiPriceDown'), icon: ArrowDown, side: 'sell' as AiDirection, tone: 'text-down' },
    { label: t('aiDirectionStop'), icon: Square, side: null, tone: 'text-muted-foreground' },
  ];
  return <TooltipProvider delayDuration={200}>
    <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5" aria-label={t('aiManage')}>
      {commands.map(({ label, icon: Icon, side, tone }) => <Tooltip key={label}>
        <TooltipTrigger asChild><Button size="icon" variant={direction === side ? 'secondary' : 'outline'} className={`size-8 shrink-0 ${tone}`} aria-label={label} aria-pressed={(direction ?? null) === side} disabled={blocked} onClick={() => save(side, reference)}><Icon className="size-4" /></Button></TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>)}
      <form className="flex items-center gap-1" onSubmit={e => { e.preventDefault(); if (validAiReference(inputPrice)) void save(direction ?? null, inputPrice); }}>
        <Input className="num h-8 w-28" type="number" step="any" min={0.0002 * RATES[currency]} value={price} disabled={blocked} onChange={e => setPrice(e.target.value)} aria-label={`${t('aiReference')} (${currency})`} placeholder={currency} />
        <Tooltip><TooltipTrigger asChild><Button type="submit" size="icon" variant="outline" className="size-8" aria-label={t('aiApply')} disabled={blocked || !validAiReference(inputPrice)}><Check className="size-4" /></Button></TooltipTrigger><TooltipContent>{t('aiApply')}</TooltipContent></Tooltip>
        <Tooltip><TooltipTrigger asChild><Button type="button" size="icon" variant="ghost" className="size-8" aria-label={t('aiBandClear')} disabled={blocked || reference === null} onClick={() => save(direction ?? null, null)}><X className="size-4" /></Button></TooltipTrigger><TooltipContent>{t('aiBandClear')}</TooltipContent></Tooltip>
      </form>
      {reference !== null && <span className="num basis-full text-right text-xs text-muted-foreground">{fmtMoney(reference * 0.5, currency)} – {fmtMoney(reference * 2, currency)}</span>}
      {settings.isError && <span className="text-xs text-destructive">{t('actionFailed')}</span>}
    </div>
  </TooltipProvider>;
}