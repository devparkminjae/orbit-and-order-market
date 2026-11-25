import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { authorizeCompanyLogo } from './company-logo-access';

export const getCompanyLogoUrl = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ path: z.string().min(1).max(1024) }))
  .handler(async ({ context, data }) => {
    const url = await authorizeCompanyLogo(
      data.path,
      context.userId,
      async () => {
        const stock = await context.supabase.from('stocks').select('id').eq('logo_url', `company-logo:${data.path}`).limit(1).maybeSingle();
        if (stock.error) throw new Error('Photo unavailable');
        return stock.data !== null;
      },
      async () => {
        const signed = await context.supabase.storage.from('company-logos').createSignedUrl(data.path, 3600);
        return signed.error ? null : signed.data.signedUrl;
      },
      async () => {
        // Privileged signing is permitted only after the caller-visible stock reference check.
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const signed = await supabaseAdmin.storage.from('company-logos').createSignedUrl(data.path, 3600);
        return signed.error ? null : signed.data.signedUrl;
      },
    );
    if (!url) return null;
    const serverBase = process.env['SUPABASE_URL'];
    const browserBase = import.meta.env['VITE_SUPABASE_URL'];
    return serverBase && browserBase ? url.replace(`${serverBase}/storage/v1/`, `${browserBase}/storage/v1/`) : url;
  });