import { useContext, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Trophy, RefreshCw, HandCoins, History } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LangContext, useT } from '@/lib/i18n';
import { fmtMoney, type Currency } from '@/lib/money';
import { totalWealth } from '@/lib/wealth-rules';
import { countryFlag } from '@/lib/country-flag';
import { DonationDialog } from './DonationDialog';

export function WealthRankings({ currency, userId, cash, administrator, onDone }: { currency: Currency; userId: string; cash:number; administrator:boolean; onDone:()=>void }) {
  const t=useT(); const qc=useQueryClient(); const lang=useContext(LangContext);
  const countryNames=new Intl.DisplayNames([lang],{type:'region'});
  const flag=(country:string|null)=>{
    const symbol=countryFlag(country);
    const label=symbol==='🌐'?t('globalFallback'):countryNames.of(country?.toUpperCase()??'')??country??'';
    return <span role="img" aria-label={label} title={label} className="ml-1 inline-block whitespace-nowrap align-middle text-base leading-none">{symbol}</span>;
  };
  const [open,setOpen]=useState(false); const [history,setHistory]=useState(false); const [recipient,setRecipient]=useState<string|null>(null);
  const rankings=useQuery({queryKey:['wealthRankings','country',userId],refetchInterval:open?15000:60000,queryFn:async()=>{
    const {data,error}=await supabase.rpc('player_wealth_leaderboard_with_country');if(error)throw error;return data??[];
  }});
  const transfers=useQuery({queryKey:['cashTransfers',userId],enabled:open&&history,refetchInterval:open&&history?15000:false,queryFn:async()=>{
    const {data,error}=await supabase.from('cash_transfers').select('id,sender_id,sender_name,recipient_name,amount,kind,created_at').order('created_at',{ascending:false}).limit(50);
    if(error)throw error;return data??[];
  }});
  const own=rankings.data?.find(row=>row.is_self);
  const ownWealth=own?totalWealth({cash:Number(own.cash),reserved_cash:Number(own.reserved_cash),stock_value:Number(own.stock_value)}):0;
  const done=()=>{void qc.invalidateQueries({queryKey:['wealthRankings']});void qc.invalidateQueries({queryKey:['cashTransfers']});onDone();};
  return <>
    <Button variant="outline" size="sm" className="h-auto min-h-9 max-w-full border-primary py-2 text-primary" onClick={()=>setOpen(true)}>
      <Trophy className="size-4 shrink-0" /><span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span>{t('wealthRankings')}</span>{own&&<span className="num font-semibold">#{own.rank}</span>}{own&&<span className="num break-all text-xs text-foreground">{fmtMoney(ownWealth,currency)}</span>}</span>
    </Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><Trophy className="size-5 text-primary" />{t('wealthRankings')}</DialogTitle></DialogHeader>
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        {own&&<div className="min-w-0 flex-1 text-sm"><span className="font-semibold">{t('you')} · #{own.rank}</span><span className="num ml-3 break-all text-primary">{fmtMoney(ownWealth,currency)}</span></div>}
        <Button variant="outline" size="icon" className="ml-auto shrink-0" title={t('aiRestore')} aria-label={t('aiRestore')} disabled={rankings.isFetching||transfers.isFetching} onClick={()=>{void rankings.refetch();if(history)void transfers.refetch();}}><RefreshCw className="size-4" /></Button>
      </div>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant={history?'ghost':'secondary'} onClick={()=>setHistory(false)}><Trophy className="size-4" />{t('rank')}</Button><Button size="sm" variant={history?'secondary':'ghost'} onClick={()=>setHistory(true)}><History className="size-4" />{t('transferHistory')}</Button></div>
      {history?<div className="max-h-[55dvh] overflow-auto">
        {transfers.isPending?<p className="py-4 text-muted-foreground">{t('loading')}</p>:transfers.isError?<p role="alert" className="py-4 text-destructive">{t('actionFailed')}</p>:!transfers.data?.length?<p className="py-4 text-muted-foreground">{t('noTransfers')}</p>:<ul className="divide-y">{transfers.data.map(row=>{
          const sent=row.sender_id===userId;
          return <li key={row.id} className="py-3 text-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><span className="font-semibold">{t(row.kind==='government'?'governmentSupport':'donate')} · {t(sent?'sent':'received')}</span><p className="break-all text-muted-foreground">{sent?row.recipient_name:row.sender_name}</p></div><span className="num shrink-0 font-semibold">{sent?'−':'+'}{fmtMoney(Number(row.amount),currency)}</span></div><p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</p></li>;
        })}</ul>}
      </div>:rankings.isPending?<p className="py-6 text-center text-muted-foreground">{t('loading')}</p>:rankings.isError?<p role="alert" className="py-6 text-center text-destructive">{t('actionFailed')}</p>:!rankings.data?.length?<p className="py-6 text-center text-muted-foreground">{t('noPlayers')}</p>:<div className="max-h-[55dvh] overflow-auto">
        <table className="w-full table-fixed text-sm"><thead className="sticky top-0 bg-background text-xs text-muted-foreground"><tr><th className="w-10 py-2 text-left font-medium">{t('rank')}</th><th className="py-2 text-left font-medium">{t('nickname')}</th><th className="w-[40%] py-2 text-right font-medium">{t('totalWealth')} ({currency})</th><th className="w-11"><span className="sr-only">{t('donate')}</span></th></tr></thead>
          <tbody className="divide-y">{rankings.data.map((row,index)=><tr key={`${row.username}-${index}`} aria-current={row.is_self?'true':undefined} className={row.is_self?'bg-primary/10':''}>
            <td className="num py-3 align-top font-semibold text-primary">{row.rank}</td><td className="break-all py-3 pr-2 align-top font-medium">{row.username}{flag(row.country)}{row.is_self&&<span className="ml-1 text-xs text-primary">({t('you')})</span>}</td>
            <td className="num break-all py-3 text-right align-top font-semibold">{fmtMoney(row.is_self?ownWealth:Number(row.total_wealth),currency)}</td>
            <td className="py-2 pl-2 align-top">{!row.is_self&&<Button variant="ghost" size="icon" title={t(administrator?'governmentSupport':'donate')} aria-label={`${row.username} · ${t(administrator?'governmentSupport':'donate')}`} onClick={()=>setRecipient(row.username)}><HandCoins className="size-4" /></Button>}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </DialogContent></Dialog>
    {recipient&&<DonationDialog recipient={recipient} cash={cash} currency={currency} administrator={administrator} onClose={()=>setRecipient(null)} onDone={done} />}
  </>;
}
