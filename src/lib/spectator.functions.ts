import { createServerFn } from '@tanstack/react-start';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { spectatorReadSchema, type SpectatorSnapshot, type SpectatorCandle } from './spectator';

export const readSpectatorMarket = createServerFn({ method: 'GET' })
  .inputValidator(spectatorReadSchema)
  .handler(async ({ data }) => {
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    const url = process.env['SUPABASE_URL'];
    if (!key || !url) throw new Error('Market unavailable');
    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (headers.get('Authorization') === `Bearer ${key}` && key.startsWith('sb_')) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      } },
    });
    const result = await client.rpc('spectator_market_read', { p_kind: data.kind, p_stock: data.stock, p_bucket: data.bucket, p_count: data.count });
    if (result.error) throw new Error('Market unavailable');
    return result.data;
  });

export const getSpectatorSnapshot = createServerFn({ method: 'GET' })
  .inputValidator(z.object({ stock: z.string().optional() }))
  .handler(async ({ data }): Promise<SpectatorSnapshot> => {
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    const url = process.env['SUPABASE_URL'];
    if (!key || !url) throw new Error('Market unavailable');
    const client = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      } },
    });
    const result = await client.rpc('spectator_market_read', { p_kind: 'snapshot' });
    if (result.error || !result.data) throw new Error('Market unavailable');
    const snapshot = result.data as unknown as Omit<SpectatorSnapshot, 'chart'>;
    // Privileged signing is limited to references returned by the public listed-stock projection.
    const stocks = await Promise.all(snapshot.stocks.map(async stock => {
      if (!stock.logo_url?.startsWith('company-logo:')) return stock;
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const signed = await supabaseAdmin.storage.from('company-logos').createSignedUrl(stock.logo_url.slice(13), 3600);
      const browserBase = import.meta.env['VITE_SUPABASE_URL'];
      const logo = signed.data?.signedUrl;
      return { ...stock, logo_url: logo && browserBase ? logo.replace(`${url}/storage/v1/`, `${browserBase}/storage/v1/`) : null };
    }));
    const stock = stocks.find(s => s.id === data.stock) ?? stocks[0];
    const chart = stock ? await client.rpc('spectator_market_read', { p_kind: 'candles', p_stock: stock.id, p_bucket: 360, p_count: 39 }) : null;
    if (chart?.error) throw new Error('Chart unavailable');
    return { ...snapshot, stocks, chart: stock ? { stockId: stock.id, rows: (chart?.data ?? []) as unknown as SpectatorCandle[] } : null };
  });