import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Building2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { deleteManagedCompany, listManagedCompanies } from '@/lib/admin-companies.functions';
import { useT } from '@/lib/i18n';

export function AdminCompanies({ userId, onDone }: { userId: string; onDone: () => void }) {
  const t = useT(); const qc = useQueryClient();
  const load = useServerFn(listManagedCompanies);
  const remove = useServerFn(deleteManagedCompany);
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const companies = useQuery({ queryKey: ['managedCompanies', userId], queryFn: () => load(), staleTime: 0, gcTime: 0, retry: false });
  const data = companies.data?.userId === userId ? companies.data : undefined;
  async function confirm() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      await remove({ data: { companyId: selected.id } });
      setSelected(null); toast.success(t('companyDeleted'));
      await Promise.all([companies.refetch(), qc.invalidateQueries({ queryKey: ['company'] })]); onDone();
    } catch { toast.error(t('actionFailed')); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 border-b pb-6">
    <h3 className="flex items-center gap-2 font-semibold"><Building2 className="size-4" />{t('companyManage')}</h3>
    {companies.isError ? <div className="flex items-center gap-2"><span className="text-destructive">{t('actionFailed')}</span><Button variant="outline" onClick={() => void companies.refetch()}>{t('retry')}</Button></div> : !data ? <p className="text-muted-foreground">{t('loading')}</p> : data.companies.length ? <ul className="divide-y">{data.companies.map((c) => <li key={c.id} className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1"><div className="break-all font-medium">{c.name}</div><div className="text-xs text-muted-foreground">{c.owner} · {t(c.listed ? 'listed' : 'unlisted')}</div></div>
      <Button variant="outline" size="sm" className="shrink-0 text-destructive" title={t('deleteCompany')} aria-label={`${c.name} · ${t('deleteCompany')}`} onClick={() => setSelected(c)}><Trash2 className="size-4" /><span className="hidden sm:inline">{t('deleteCompany')}</span></Button>
    </li>)}</ul> : <p className="text-muted-foreground">{t('noCompanies')}</p>}
    <Dialog open={selected !== null} onOpenChange={(open) => { if (!open && !busy) setSelected(null); }}>
      <DialogContent><DialogHeader><DialogTitle>{selected?.name} · {t('deleteCompany')}</DialogTitle><DialogDescription>{t('companyDeleteConfirm')}</DialogDescription></DialogHeader>
        <div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setSelected(null)}>{t('cancel')}</Button><Button variant="destructive" disabled={busy} onClick={() => void confirm()}>{busy ? t('loading') : t('deleteCompany')}</Button></div>
      </DialogContent>
    </Dialog>
  </section>;
}
