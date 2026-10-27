import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bot, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { validAiCount, AI_INITIAL_CASH } from '@/lib/ai-rules';

export function AiControls({ onDone }: { onDone: () => void }) {
  const t = useT(); const [count,setCount] = useState('10'); const [busy,setBusy] = useState(false);
  const status = useQuery({queryKey:['adminAi'],refetchInterval:5000,queryFn:async()=>{
    const {data,error}=await supabase.rpc('admin_ai_status'); if(error) throw error;
    return data as {active_count:number;total_count:number;cash:number};
  }});
  async function action(reset?: number) {
    if (reset !== undefined && !window.confirm(`${t('aiConfirm')} $${reset.toLocaleString()} ${t('aiPreserve')}`)) return;
    setBusy(true);
    try {
      const result = reset === undefined ? await supabase.rpc('admin_set_ai_count',{p_count:Number(count)}) : await supabase.rpc('admin_reset_ai_cash',{p_cash:reset});
      if(result.error) throw result.error;
      await status.refetch(); onDone(); toast.success(t('aiDone'));
    } catch { toast.error(t('actionFailed')); } finally {setBusy(false);}
  }
  return <section className="space-y-3 border-b pb-5">
    <h3 className="flex items-center gap-2 font-semibold"><Bot className="size-4" />{t('aiManage')}</h3>
    <div className="text-sm text-muted-foreground">{t('aiCount')}: <span className="num text-foreground">{status.data?.active_count ?? '…'}</span> · {t('cash')}: <span className="num">${Number(status.data?.cash??0).toLocaleString()}</span></div>
    <div className="flex flex-wrap items-center gap-2"><label htmlFor="ai-count" className="text-sm">{t('aiCount')} (10–100)</label><Input id="ai-count" type="number" min={10} max={100} step={1} value={count} onChange={e=>setCount(e.target.value)} className="w-24" /><Button disabled={busy||!validAiCount(Number(count))} onClick={()=>action()}>{t('aiApply')}</Button></div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>action(AI_INITIAL_CASH)}><RotateCcw className="size-4" />{t('aiReset')} ($50,000)</Button>{[5000,10000].map(value=><Button key={value} variant="secondary" disabled={busy} onClick={()=>action(value)}>${value.toLocaleString()} {t('aiRestore')}</Button>)}</div>
    <p className="text-xs text-muted-foreground">{t('aiPreserve')}</p>
  </section>;
}