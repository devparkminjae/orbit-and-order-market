import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bot, RotateCcw, Power } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { validAiCount, AI_INITIAL_CASH, AI_DEFAULT_COUNT } from '@/lib/ai-rules';

type AiAccount = {id:string;username:string;bot_active:boolean;cash:number;reserved_cash:number;stock_value:number};

export function AiControls({ onDone }: { onDone: () => void }) {
  const t = useT(); const [count,setCount] = useState(String(AI_DEFAULT_COUNT)); const [busy,setBusy] = useState(false); const [expanded,setExpanded] = useState(false);
  const bots = useQuery({queryKey:['adminAiList'],enabled:expanded,refetchInterval:5000,queryFn:async()=>{
    const {data,error}=await supabase.rpc('admin_ai_list'); if(error) throw error;
    return data as unknown as AiAccount[];
  }});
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
      await Promise.all([status.refetch(),bots.refetch()]); onDone(); toast.success(t('aiDone'));
    } catch { toast.error(t('actionFailed')); } finally {setBusy(false);}
  }
  async function individual(bot:AiAccount,reset:boolean) {
    if(reset&&!window.confirm(`${bot.username}: ${t('aiConfirm')} $${AI_INITIAL_CASH.toLocaleString()}`)) return;
    setBusy(true);
    try {
      const result=reset?await supabase.rpc('admin_reset_one_ai',{p_bot:bot.id}):await supabase.rpc('admin_toggle_ai',{p_bot:bot.id,p_active:!bot.bot_active});
      if(result.error) throw result.error;
      await Promise.all([status.refetch(),bots.refetch()]); onDone(); toast.success(t('aiDone'));
    } catch {toast.error(t('actionFailed'));} finally {setBusy(false);}
  }
  return <section className="space-y-3 border-b pb-5">
    <h3 className="flex items-center gap-2 font-semibold"><Bot className="size-4" />{t('aiManage')}</h3>
    <Button variant="outline" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}><Bot className="size-4" />AI · {t('totalValue')}</Button>
    <div className="text-sm text-muted-foreground">{t('aiCount')}: <span className="num text-foreground">{status.data?.active_count ?? '…'}</span> · {t('cash')}: <span className="num">${Number(status.data?.cash??0).toLocaleString()}</span></div>
    <div className="flex flex-wrap items-center gap-2"><label htmlFor="ai-count" className="text-sm">{t('aiCount')} (10–100)</label><Input id="ai-count" type="number" min={10} max={100} step={1} value={count} onChange={e=>setCount(e.target.value)} className="w-24" /><Button disabled={busy||!validAiCount(Number(count))} onClick={()=>action()}>{t('aiApply')}</Button></div>
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>action(AI_INITIAL_CASH)}><RotateCcw className="size-4" />{t('aiReset')} (${AI_INITIAL_CASH.toLocaleString()})</Button>{[5000,10000].map(value=><Button key={value} variant="secondary" disabled={busy} onClick={()=>action(value)}>${value.toLocaleString()} {t('aiRestore')}</Button>)}</div>
    <p className="text-xs text-muted-foreground">{t('aiPreserve')}</p>
    {expanded&&<div className="max-h-96 overflow-auto divide-y rounded-md border">
      {bots.isError?<p className="p-3 text-destructive">{t('actionFailed')}</p>:bots.isPending?<p className="p-3">{t('loading')}</p>:bots.data?.map((bot,index)=><div key={bot.id} className="flex flex-wrap items-center gap-3 p-3">
        <div className="min-w-40 flex-1"><div className="font-semibold">AI {index+1} · {bot.username.startsWith('AI ')&&bot.username.length<20?bot.username.slice(3):bot.id.slice(0,8)}</div><div className="num text-sm">{t('totalValue')}: ${(Number(bot.cash)+Number(bot.reserved_cash)+Number(bot.stock_value)).toLocaleString(undefined,{maximumFractionDigits:2})}</div><div className="num text-xs text-muted-foreground">{t('cash')}: ${Number(bot.cash).toLocaleString(undefined,{maximumFractionDigits:2})} · {t('aiReserved')}: ${Number(bot.reserved_cash).toLocaleString(undefined,{maximumFractionDigits:2})} · {t('shares')}: ${Number(bot.stock_value).toLocaleString(undefined,{maximumFractionDigits:2})}</div></div>
        <Button size="sm" variant="outline" disabled={busy} onClick={()=>individual(bot,true)}><RotateCcw className="size-4" />{t('aiReset')}</Button>
        <Button size="sm" variant={bot.bot_active?'destructive':'secondary'} disabled={busy} onClick={()=>individual(bot,false)}><Power className="size-4" />{t(bot.bot_active?'aiOff':'aiOn')}</Button>
      </div>)}
    </div>}
  </section>;
}