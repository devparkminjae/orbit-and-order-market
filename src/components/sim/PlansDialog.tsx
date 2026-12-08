import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Crown, CreditCard, RefreshCw, Check } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useT, type TKey } from '@/lib/i18n';
import { PAYAPP_PLANS, normalizeKoreanPhone, type PayAppPlan } from '@/lib/payapp';
import { createPayAppPayment, getPaymentAvailability } from '@/lib/payapp.functions';
import { getPaymentHistory } from '@/lib/premium.functions';
import { usePremiumStatus } from '@/hooks/use-premium-status';

const paymentLabel = (state: string): TKey => state === 'paid' ? 'paymentPaid' : state === 'cancelled' ? 'paymentCancelled' : state === 'failed' ? 'paymentFailed' : 'paymentWaiting';

export function PlansDialog({ open, onOpenChange, userId }: { open: boolean; onOpenChange: (open: boolean) => void; userId: string }) {
  const t = useT(); const qc = useQueryClient(); const premium = usePremiumStatus(userId, open);
  const [phone,setPhone] = useState(''); const [busy,setBusy] = useState<PayAppPlan | null>(null);
  const start = useServerFn(createPayAppPayment); const availability = useServerFn(getPaymentAvailability); const history = useServerFn(getPaymentHistory);
  const enabled = useQuery({ queryKey: ['paymentAvailability'], queryFn: () => availability(), enabled: open, refetchInterval: open ? 30000 : false });
  const payments = useQuery({ queryKey: ['paymentHistory',userId], queryFn: () => history(), enabled: open, refetchInterval: open ? 5000 : false });
  const administrator = premium.data?.administrator === true;
  async function purchase(plan: PayAppPlan) {
    if (busy || !normalizeKoreanPhone(phone)) return;
    setBusy(plan);
    try { const result = await start({ data: { plan, phone } }); window.location.assign(result.payUrl); }
    catch (error) { toast.error(error instanceof Error ? error.message : t('actionFailed')); setBusy(null); }
  }
  return <Dialog open={open} onOpenChange={value => { if (!busy) onOpenChange(value); }}><DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
    <DialogHeader><DialogTitle className="flex items-center gap-2"><Crown className="size-5 text-primary" />SISC · {t('plansTitle')}</DialogTitle><DialogDescription>{t('passTerms')}</DialogDescription></DialogHeader>
    {premium.data && <div className="flex flex-wrap items-center justify-between gap-2 border-y py-3 text-sm"><strong>{administrator ? t('adminFree') : premium.data.plan === 'free' ? 'FREE' : premium.data.plan === 'pro' ? 'PRO' : 'PRO+'}</strong>{!administrator && premium.data.expires_at && <span>{t('planExpires')} · {new Date(premium.data.expires_at).toLocaleDateString()}</span>}</div>}
    <div className="grid gap-4 sm:grid-cols-2">{(['pro','pro_plus'] as const).map(plan => <section key={plan} className={`min-w-0 border p-4 ${plan === 'pro_plus' ? 'border-primary' : 'border-border'}`}>
      <h3 className="flex items-center justify-between gap-2 text-lg font-bold"><span>{plan === 'pro' ? 'PRO' : 'PRO+'}</span>{premium.data?.plan === plan && <Check className="size-5 text-primary" />}</h3>
      <p className="num mt-3 text-2xl font-bold">₩{PAYAPP_PLANS[plan].amount.toLocaleString()}</p>
      <p className="mt-3 min-h-20 text-sm leading-6 text-muted-foreground">{t(plan === 'pro' ? 'proDesc' : 'proPlusDesc')}</p>
      <Button variant={plan === 'pro' ? 'outline' : 'default'} className="mt-4 w-full" disabled={administrator || busy !== null || enabled.data?.enabled !== true || !normalizeKoreanPhone(phone)} onClick={() => void purchase(plan)}><CreditCard className="size-4" />{busy === plan ? t('loading') : t('purchasePass')}</Button>
    </section>)}</div>
    {!administrator && <label className="block space-y-2 text-sm font-medium"><span>{t('paymentPhone')}</span><Input type="tel" inputMode="tel" autoComplete="tel" placeholder="010-1234-5678" value={phone} disabled={busy !== null} onChange={e => setPhone(e.target.value)} /></label>}
    {enabled.isError ? <p role="alert" className="text-sm text-destructive">{t('actionFailed')}</p> : enabled.data?.enabled === false && <p className="border-y py-3 text-sm text-muted-foreground">{t('paymentsPaused')}</p>}
    <section className="border-t pt-4"><div className="flex items-center justify-between"><h3 className="font-semibold">{t('paymentHistory')}</h3><Button size="icon" variant="ghost" aria-label={t('retry')} title={t('retry')} disabled={payments.isFetching} onClick={() => { void payments.refetch(); void qc.invalidateQueries({ queryKey: ['premiumStatus',userId] }); void qc.invalidateQueries({ queryKey: ['playerAccount',userId] }); }}><RefreshCw className="size-4" /></Button></div>
      {payments.isPending ? <p className="py-3 text-sm text-muted-foreground">{t('loading')}</p> : payments.isError ? <p role="alert" className="py-3 text-sm text-destructive">{t('actionFailed')}</p> : !payments.data.length ? <p className="py-3 text-sm text-muted-foreground">{t('noPayments')}</p> : <ul className="divide-y">{payments.data.map(payment => <li key={payment.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span>{payment.plan === 'pro' ? 'PRO' : 'PRO+'} · <span className="num">₩{payment.amount_krw.toLocaleString()}</span><span className="mt-1 block text-xs text-muted-foreground">{new Date(payment.created_at).toLocaleString()}</span></span><span className={payment.state === 'paid' ? 'text-primary' : 'text-muted-foreground'}>{t(paymentLabel(payment.state))}</span></li>)}</ul>}
    </section>
  </DialogContent></Dialog>;
}