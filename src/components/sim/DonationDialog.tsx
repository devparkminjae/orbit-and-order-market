import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { HandCoins } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { fmtMoney, RATES, type Currency } from '@/lib/money';
import { validDonation } from '@/lib/finance-rules';

export function DonationDialog({ recipient, cash, currency, administrator, onClose, onDone }: {
  recipient:string; cash:number; currency:Currency; administrator:boolean; onClose:()=>void; onDone:()=>void;
}) {
  const t=useT(); const [input,setInput]=useState(''); const [busy,setBusy]=useState(false);
  const request=useRef<string|null>(null);
  const amount=Math.round(Number(input)/RATES[currency]*100)/100;
  async function send() {
    if(busy||!validDonation(amount,cash)) return;
    request.current ??= crypto.randomUUID(); setBusy(true);
    try {
      const {error}=await supabase.rpc('donate_cash',{p_recipient:recipient,p_amount:amount,p_request:request.current});
      if(error) throw error;
      toast.success(t('transferDone'));onDone();onClose();
    } catch { toast.error(t('actionFailed')); } finally {setBusy(false);}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent>
    <DialogHeader><DialogTitle className="flex items-center gap-2"><HandCoins className="size-5 shrink-0" />{t(administrator?'governmentSupport':'donate')}</DialogTitle></DialogHeader>
    <p className="break-all font-semibold">{recipient}</p>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();void send();}}>
      <label className="block space-y-2 text-sm"><span>{t('donationAmount')} ({currency})</span><Input aria-label={`${t('donationAmount')} (${currency})`} type="number" min="0.01" step="any" required value={input} disabled={busy} onChange={e=>{setInput(e.target.value);request.current=null;}} /></label>
      <div className="num space-y-1 text-sm text-muted-foreground"><p>{t('cash')}: {fmtMoney(cash,currency)}</p>{amount>0&&Number.isFinite(amount)&&<p>{fmtMoney(amount,'USD')}</p>}</div>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('cancel')}</Button><Button disabled={busy||!validDonation(amount,cash)}><HandCoins className="size-4" />{busy?t('loading'):t(administrator?'governmentSupport':'donate')}</Button></div>
    </form>
  </DialogContent></Dialog>;
}