import { useContext, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Building2, Plus, Shirt, Monitor, Truck, Rocket, Upload, Package, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useT, LangContext, type TKey } from '@/lib/i18n';
import { PRODUCTS, purchaseProbability, validListing } from '@/lib/company-rules';
import { GLOBAL_MARKET, defaultListingMarket, marketLabel, type ListingMarket } from '@/lib/market-rules';
import { COUNTRY_CODES, regionName } from '@/lib/countries';
import { countryFlag } from '@/lib/country-flag';
import { RATES, fmtMoney, fmtNum, type Currency } from '@/lib/money';
import { companyLogoUrl } from '@/lib/company-media';
import { detectCountry } from '@/lib/country.functions';
import type { Account } from './TradeApp';

export function CompanyPanel({ canOperate, account, onDone, onListed }: { canOperate: boolean; account: Account; onDone: () => void; onListed: (id: string) => void }) {
  const t = useT(); const qc = useQueryClient(); const cur = account.currency as Currency; const lang = useContext(LangContext);
  const money = (n: number) => fmtMoney(n, cur);
  const [open, setOpen] = useState(false); const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [category, setCategory] = useState('clothing');
  const [productId, setProductId] = useState<string>('tshirt'); const [qty, setQty] = useState('10');
  const [price, setPrice] = useState(String(2.2 * RATES[cur]));
  const [issuePrice, setIssuePrice] = useState(String(RATES[cur])); const [issueShares, setIssueShares] = useState('100000');
  const [country, setCountry] = useState<string | null>(account.country ?? null);
  const [market, setMarket] = useState<ListingMarket>(defaultListingMarket(account.country));
  const [marketChosen, setMarketChosen] = useState(false);
  const detect = useServerFn(detectCountry);
  const company = useQuery({ queryKey: ['company', account.id], queryFn: async () => {
    const { data, error } = await supabase.from('companies').select('*').eq('owner_id', account.id).maybeSingle();
    if (error) throw error; return data;
  }});
  const inventory = useQuery({ queryKey: ['inventory', company.data?.id], enabled: !!company.data, queryFn: async () => {
    if (!company.data) return [];
    const { data, error } = await supabase.from('company_inventory').select('*').eq('company_id', company.data.id);
    if (error) throw error; return data ?? [];
  }});
  const sales = useQuery({ queryKey: ['sales', company.data?.id], enabled: !!company.data, queryFn: async () => {
    if (!company.data) return [];
    const { data, error } = await supabase.from('company_sales').select('*').eq('company_id', company.data.id).order('created_at', { ascending: false }).limit(20);
    if (error) throw error; return data ?? [];
  }});
  const logo = useQuery({ queryKey: ['company-logo', company.data?.logo_path], enabled: !!company.data?.logo_path, staleTime: 1800000,
    queryFn: () => companyLogoUrl(company.data?.logo_path ? `company-logo:${company.data.logo_path}` : null) });
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => { if (open && canOperate) detect().then(setCountry).catch(() => setCountry(null)); }, [open, canOperate, detect]);
  useEffect(() => { if (!marketChosen) setMarket(defaultListingMarket(country)); }, [country, marketChosen]);
  useEffect(() => { const p = PRODUCTS.find(p => p.id === productId); if (p) setPrice(String(Number((p.cost * 1.1 * RATES[cur]).toFixed(4)))); setIssuePrice(String(RATES[cur])); }, [cur, productId]);
  const product = PRODUCTS.find(p => p.id === productId) ?? PRODUCTS[0];
  const held = Number(inventory.data?.find(i => i.product === product.id)?.qty ?? 0);
  const q = Number(qty); const usdPrice = Number(price) / RATES[cur];
  const validQty = Number.isSafeInteger(q) && q > 0 && q <= 1000000;
  function fail(message: string) {
    toast.error(t(message.includes('insufficient_cash') ? 'insufficientCash' : message.includes('insufficient_inventory') ? 'insufficientInventory' : 'actionFailed'));
  }
  async function run(action: () => Promise<void>) {
    setBusy(true); try { await action(); await qc.invalidateQueries(); onDone(); } catch (e) { fail(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  async function found() {
    if (name.trim().length < 2 || name.trim().length > 40) { toast.error(t('invalidCompany')); return; }
    await run(async () => {
      let path: string | null = null;
      if (file) {
        path = `${account.id}/${crypto.randomUUID()}.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
        const { error } = await supabase.storage.from('company-logos').upload(path, file, { contentType: file.type }); if (error) throw error;
      }
      const { error } = await supabase.rpc('found_company', { p_name: name.trim(), p_logo_path: path as string });
      if (error) { if (path) await supabase.storage.from('company-logos').remove([path]); throw error; }
      toast.success(t('companyDone')); setFile(null);
    });
  }
  return <>
    <Button variant="outline" size="sm" disabled={company.isPending} onClick={() => setOpen(true)} aria-label={company.data?.name ?? t('foundCompany')}>
      {company.data ? <Building2 className="size-4" /> : <Plus className="size-4" />}<span className="max-w-36 truncate">{company.data?.name ?? t('foundCompany')}</span>
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-3">{(logo.data || preview) && <img src={logo.data ?? preview ?? ''} alt={t('logo')} className="size-10 rounded object-cover" />}{company.data?.name ?? t('foundCompany')}</DialogTitle><DialogDescription>{company.data ? (company.data.stock_id ? t('listed') : t('unlisted')) : 'PRO+'}</DialogDescription></DialogHeader>
        {!canOperate ? <p className="py-6 text-muted-foreground">{t('companyAccess')}</p> : !company.data ? <form className="space-y-4" onSubmit={e => { e.preventDefault(); found(); }}>
          <label className="block space-y-2"><span className="text-sm">{t('companyName')}</span><Input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={40} required /></label>
          <label className="block space-y-2"><span className="flex items-center gap-2 text-sm"><Upload className="size-4" />{t('logo')}</span><Input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
            const f = e.target.files?.[0]; if (!f) { setFile(null); return; }
            if (!['image/png','image/jpeg','image/webp'].includes(f.type) || f.size > 2 * 1024 * 1024) { toast.error(t('logoLimit')); e.target.value = ''; return; } setFile(f);
          }} /></label>
          <Button type="submit" disabled={busy}><Building2 className="size-4" />{t('foundCompany')}</Button>
        </form> : <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"><span className="num text-sm">{t('cash')} {money(account.cash)}</span><span className="text-xs text-muted-foreground">{t('countryMarket')}: {marketLabel(market)}</span></div>
          <section>
            <h3 className="mb-3 flex items-center gap-2 font-semibold"><Package className="size-4" />{t('production')}</h3>
            <div className="mb-3 flex flex-wrap gap-2">{[{ id:'clothing', Icon:Shirt },{ id:'electronics', Icon:Monitor },{ id:'vehicles', Icon:Truck },{ id:'space', Icon:Rocket }].map(({id,Icon}) => <Button key={id} size="sm" variant={category === id ? 'default' : 'secondary'} onClick={() => {
              setCategory(id); const next = PRODUCTS.find(p => p.category === id); if (next) setProductId(next.id);
            }}><Icon className="size-4" />{t(id as TKey)}</Button>)}</div>
            {category === 'space' ? <p className="py-4 text-muted-foreground">{t('spaceLater')}</p> : <>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">{PRODUCTS.filter(p => p.category === category).map(p => <Button key={p.id} variant={productId === p.id ? 'outline' : 'ghost'} className="h-auto min-h-16 flex-col items-start border p-3 text-left" onClick={() => setProductId(p.id)}><span>{t(p.id)}</span><span className="num text-xs text-muted-foreground">{t('unitCost')} {money(p.cost)} · {t('inventory')} {fmtNum(Number(inventory.data?.find(i => i.product === p.id)?.qty ?? 0))}</span></Button>)}</div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">{t('qty')}<Input aria-label={t('qty')} type="number" min={1} max={1000000} step={1} value={qty} onChange={e => setQty(e.target.value)} /></label>
                <label className="space-y-1 text-sm">{t('salePrice')} ({cur})<Input aria-label={t('salePrice')} type="number" min={product.cost*RATES[cur]} step="any" value={price} onChange={e => setPrice(e.target.value)} /></label>
              </div>
              <div className="my-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{t('unitCost')} {money(product.cost)} · {t('inventory')} {fmtNum(held)}</span><span className="num">{t('demand')} {(purchaseProbability(usdPrice/product.cost)*100).toFixed(1)}%</span></div>
              <div className="grid gap-2 sm:grid-cols-2"><Button disabled={busy || !validQty || product.cost*q>account.cash} onClick={() => run(async () => { const { error } = await supabase.rpc('produce_product', {p_product:product.id,p_qty:q}); if(error) throw error; toast.success(t('productionDone')); })}><Package className="size-4" />{t('produce')} · {money(product.cost*(validQty?q:0))}</Button>
                <Button variant="secondary" disabled={busy || !validQty || held<q || !Number.isFinite(usdPrice) || usdPrice<product.cost} onClick={() => run(async () => { const { data,error } = await supabase.rpc('sell_product', {p_product:product.id,p_qty:q,p_price:usdPrice}); if(error) throw error; const r=data as {sold:number;revenue:number}; toast.success(`${t('saleDone')} · ${r.sold}/${q} · ${money(r.revenue)}`); })}>{t('sellGoods')}</Button></div>
            </>}
          </section>
          <section className="border-t pt-4"><h3 className="mb-3 flex items-center gap-2 font-semibold"><TrendingUp className="size-4" />{t('listStock')}</h3>
            {company.data.stock_id ? <Button variant="outline" onClick={() => { if(company.data?.stock_id) onListed(company.data.stock_id); setOpen(false); }}>{company.data.name} · {t('listed')}</Button> : <>
              <div className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">{t('issuePrice')} ({cur})<Input aria-label={t('issuePrice')} type="number" min={.1*RATES[cur]} step="any" value={issuePrice} onChange={e => setIssuePrice(e.target.value)} /></label><label className="space-y-1 text-sm">{t('issueShares')}<Input aria-label={t('issueShares')} type="number" min={100000} step={1} value={issueShares} onChange={e => setIssueShares(e.target.value)} /></label></div>
              <label className="mt-3 block space-y-1 text-sm">{t('countryMarket')}<select aria-label={t('countryMarket')} value={market} onChange={e => { setMarketChosen(true); setMarket(e.target.value as ListingMarket); }} className="max-h-48 w-full rounded border bg-card px-2 py-1"><option value={GLOBAL_MARKET}>{countryFlag(null)} {t('marketGlobal')}</option>{COUNTRY_CODES.map(c => <option key={c} value={c}>{countryFlag(c)} {regionName(c, lang)}</option>)}</select></label>
              <p className="my-3 text-xs text-muted-foreground">{t('listingMinimum')}</p>
              <Button disabled={busy || !validListing(Number(issuePrice)/RATES[cur],Number(issueShares))} onClick={() => run(async () => { const {data,error} = await supabase.rpc('list_company',{p_price:Number(issuePrice)/RATES[cur],p_shares:Number(issueShares),p_market:market}); if(error) throw error; toast.success(t('listingDone')); if(data) onListed(data); })}>{t('listStock')}</Button>
            </>}
          </section>
          <section className="border-t pt-4"><h3 className="mb-2 font-semibold">{t('salesHistory')}</h3>{sales.data?.length ? <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead className="text-muted-foreground"><tr><th className="py-2">{t('name')}</th><th>{t('soldQty')}</th><th>{t('revenue')}</th></tr></thead><tbody>{sales.data.map(s => <tr key={s.id} className="border-t"><td className="py-2">{t(s.product as TKey)}<div className="text-muted-foreground">{new Date(s.created_at).toLocaleString()}</div></td><td className="num">{fmtNum(s.sold)} / {fmtNum(s.offered)}</td><td className="num">{money(Number(s.revenue))}</td></tr>)}</tbody></table></div> : <p className="text-sm text-muted-foreground">{t('empty')}</p>}</section>
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}