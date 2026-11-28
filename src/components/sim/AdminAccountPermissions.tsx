import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { assignManagedStock, listManagedStocks, setManagedDeputy } from '@/lib/admin-accounts.functions';
import { useT } from '@/lib/i18n';

export function AdminAccountPermissions({ account, userId, onClose, onDone }: {
  account: {id:string;username:string;administrator:boolean;deputy:boolean}; userId:string; onClose:()=>void; onDone:()=>void;
}) {
  const t=useT(); const load=useServerFn(listManagedStocks); const deputy=useServerFn(setManagedDeputy); const assign=useServerFn(assignManagedStock);
  const [enabled,setEnabled]=useState(account.deputy); const [stock,setStock]=useState(''); const [busy,setBusy]=useState(false);
  const stocks=useQuery({queryKey:['managedStockAssignments',userId],queryFn:()=>load(),staleTime:0,gcTime:0,retry:false});
  async function changeDeputy(next:boolean) {
    setBusy(true);
    try { await deputy({data:{userId:account.id,enabled:next}});setEnabled(next);onDone();toast.success(t('roleChanged')); }
    catch { toast.error(t('actionFailed')); } finally { setBusy(false); }
  }
  async function saveStock() {
    if(!stock||busy) return;
    setBusy(true);
    try { await assign({data:{userId:account.id,stockId:stock}});await stocks.refetch();onDone();toast.success(t('roleChanged')); }
    catch { toast.error(t('actionFailed')); } finally {setBusy(false);}
  }
  const rows=stocks.data?.userId===userId?stocks.data.stocks:[];
  return <Dialog open onOpenChange={open=>{if(!open&&!busy) onClose();}}><DialogContent>
    <DialogHeader><DialogTitle className="break-all">{account.username} · {t('permissions')}</DialogTitle></DialogHeader>
    {!account.administrator && <label className="flex items-center gap-3 border-b py-3"><Checkbox checked={enabled} disabled={busy} onCheckedChange={value=>void changeDeputy(value===true)} /><span><span className="block font-semibold">{t('deputy')}</span><span className="text-sm text-muted-foreground">{t('deputyNewsOnly')}</span></span></label>}
    <form className="space-y-3" onSubmit={e=>{e.preventDefault();void saveStock();}}>
      <label className="block space-y-2 text-sm"><span className="font-semibold">{t('stockManager')}</span><select aria-label={t('stockManager')} className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-foreground" value={stock} disabled={busy||stocks.isPending} onChange={e=>setStock(e.target.value)}><option value="">{t('chooseStocks')}</option>{rows.map(s=><option key={s.id} value={s.id}>{s.name} · {s.managerName}</option>)}</select></label>
      {stocks.isError&&<p role="alert" className="text-sm text-destructive">{t('actionFailed')}</p>}
      <ul className="max-h-48 overflow-auto text-sm text-muted-foreground">{rows.filter(s=>s.managerId===account.id).map(s=><li key={s.id} className="border-b py-2">{s.name}</li>)}</ul>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('cancel')}</Button><Button disabled={busy||!stock}>{busy?t('loading'):t('assignManager')}</Button></div>
    </form>
  </DialogContent></Dialog>;
}