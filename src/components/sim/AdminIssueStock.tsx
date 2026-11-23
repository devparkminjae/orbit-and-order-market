import { useContext, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { validListing } from '@/lib/company-rules';
import { GLOBAL_MARKET, defaultListingMarket, type ListingMarket } from '@/lib/market-rules';
import { COUNTRY_CODES, regionName } from '@/lib/countries';
import { countryFlag } from '@/lib/country-flag';
import { LangContext } from '@/lib/i18n';

export function AdminIssueStock({ onDone }: { onDone: () => void }) {
  const lang = useContext(LangContext);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('1');
  const [shares, setShares] = useState('100000');
  const [market, setMarket] = useState<ListingMarket>(defaultListingMarket(null));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function issue(): Promise<void> {
    const p = Number(price), q = Number(shares);
    if (name.trim().length < 2) { toast.error('이름은 2자 이상'); return; }
    if (!validListing(p, q)) { toast.error('최소 $0.1/주, 100,000주 이상'); return; }
    setBusy(true);
    try {
      let path: string | null = null;
      if (file) {
        const { data: u } = await supabase.auth.getUser();
        path = `${u.user?.id}/stock-${Date.now()}-${file.name.replace(/[^\w.]/g, '')}`;
        const up = await supabase.storage.from('company-logos').upload(path, file);
        if (up.error) throw up.error;
      }
      const { error } = await supabase.rpc('admin_issue_stock' as never, { p_name: name.trim(), p_price: p, p_shares: q, p_logo_path: path, p_market: market } as never);
      if (error) throw error;
      toast.success('주식 발행 완료');
      setName(''); setFile(null); onDone();
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-2 rounded-lg border p-4">
      <h3 className="font-semibold">주식 발행 (회사 없이)</h3>
      <input className="w-full rounded border bg-background px-2 py-1" placeholder="주식 이름" value={name} onChange={e => setName(e.target.value)} />
      <div className="flex gap-2">
        <input className="w-full rounded border bg-background px-2 py-1" type="number" step="0.1" min="0.1" value={price} onChange={e => setPrice(e.target.value)} placeholder="주당 가격 $" />
        <input className="w-full rounded border bg-background px-2 py-1" type="number" min="100000" value={shares} onChange={e => setShares(e.target.value)} placeholder="주식 수" />
      </div>
      <label className="block space-y-1 text-sm">상장 시장
        <select aria-label="상장 시장" value={market} onChange={e => setMarket(e.target.value as ListingMarket)} className="max-h-48 w-full rounded border bg-background px-2 py-1">
          <option value={GLOBAL_MARKET}>{countryFlag(null)} 글로벌</option>
          {COUNTRY_CODES.map(c => <option key={c} value={c}>{countryFlag(c)} {regionName(c, lang)}</option>)}
        </select>
      </label>
      <input type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <button disabled={busy} onClick={issue} className="rounded bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">발행하기</button>
    </div>
  );
}
