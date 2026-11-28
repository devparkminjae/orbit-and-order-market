import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight, KeyRound, Search, Users, Shield } from 'lucide-react';
import { AdminAccountPermissions } from './AdminAccountPermissions';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { listManagedAccounts, resetAccountPassword } from '@/lib/admin-accounts.functions';
import { useT } from '@/lib/i18n';
import { fmtMoney } from '@/lib/money';

export function AdminAccounts({ userId }: { userId: string }) {
  const t = useT();
  const load = useServerFn(listManagedAccounts);
  const reset = useServerFn(resetAccountPassword);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<{ id: string; username: string } | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [permissions,setPermissions]=useState<{id:string;username:string;administrator:boolean;deputy:boolean}|null>(null);
  const accounts = useQuery({ queryKey: ['managedAccounts', userId, filter, page], queryFn: () => load({ data: { search: filter, page } }), staleTime: 0, gcTime: 0, retry: false });
  const data = accounts.data?.userId === userId ? accounts.data : undefined;
  function close() { setSelected(null); setPassword(''); setConfirm(''); }
  async function save() {
    if (!selected || password.length < 4 || password !== confirm || busy) return;
    setBusy(true);
    try {
      await reset({ data: { userId: selected.id, password } });
      close(); toast.success(t('passwordResetDone'));
    } catch { toast.error(t('actionFailed')); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 border-b pb-6">
    <h3 className="flex items-center gap-2 font-semibold"><Users className="size-4" />{t('accountManage')}</h3>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setFilter(search.trim()); setPage(0); }}>
      <Input aria-label={t('nickname')} placeholder={t('nickname')} maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} />
      <Button type="submit" variant="outline" size="icon" aria-label={t('search')} title={t('search')}><Search className="size-4" /></Button>
    </form>
    {accounts.isError ? <div className="flex items-center gap-2"><span className="text-destructive">{t('actionFailed')}</span><Button variant="outline" onClick={() => void accounts.refetch()}>{t('retry')}</Button></div> : !data ? <p className="text-muted-foreground">{t('loading')}</p> : <>
      <ul className="divide-y">{data.accounts.map((account) => <li key={account.id} className="flex items-center gap-3 py-3">
        <div className="min-w-0 flex-1"><div className="break-all font-medium">{account.username}{(account.administrator||account.deputy) && <span className="ml-2 text-xs text-muted-foreground">{t(account.administrator?'admin':'deputy')}</span>}</div><div className="text-xs text-muted-foreground">{t('cash')} · {fmtMoney(Number(account.cash), 'USD')}</div></div>
        <Button variant="outline" size="icon" className="shrink-0" title={t('permissions')} aria-label={`${account.username} · ${t('permissions')}`} onClick={()=>setPermissions(account)}><Shield className="size-4" /></Button>
        <Button variant="outline" size="sm" className="shrink-0" title={t('resetPassword')} aria-label={`${account.username} · ${t('resetPassword')}`} onClick={() => { close(); setSelected(account); }}><KeyRound className="size-4" /><span className="hidden sm:inline">{t('resetPassword')}</span></Button>
      </li>)}</ul>
      {!data.accounts.length && <p className="text-muted-foreground">{t('noPlayers')}</p>}
      <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">{page + 1} / {Math.max(1, Math.ceil(data.total / 25))}</span><div className="flex gap-2"><Button variant="outline" size="icon" aria-label={t('previousPage')} title={t('previousPage')} disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button><Button variant="outline" size="icon" aria-label={t('nextPage')} title={t('nextPage')} disabled={(page + 1) * 25 >= data.total} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button></div></div>
    </>}
    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !busy) close(); }}>
      <DialogContent><DialogHeader><DialogTitle>{selected?.username} · {t('resetPassword')}</DialogTitle></DialogHeader>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <label className="block space-y-1 text-sm"><span>{t('newPassword')}</span><Input type="password" autoComplete="new-password" minLength={4} maxLength={64} required value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} /></label>
          <label className="block space-y-1 text-sm"><span>{t('confirmPassword')}</span><Input type="password" autoComplete="new-password" minLength={4} maxLength={64} required value={confirm} disabled={busy} onChange={(e) => setConfirm(e.target.value)} /></label>
          {confirm && password !== confirm && <p className="text-sm text-destructive">{t('passwordMismatch')}</p>}
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={close}>{t('cancel')}</Button><Button type="submit" disabled={busy || password.length < 4 || password !== confirm}>{busy ? t('loading') : t('resetPassword')}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
    {permissions&&<AdminAccountPermissions account={permissions} userId={userId} onClose={()=>setPermissions(null)} onDone={()=>void accounts.refetch()} />}
  </section>;
}