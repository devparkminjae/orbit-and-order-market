import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const detectCountry = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: account, error } = await context.supabase.from('accounts').select('country').eq('id', context.userId).single();
    if (error) throw error;
    if (account.country) return account.country;
    const country = getRequestHeaders().get('cf-ipcountry')?.toUpperCase();
    if (!country || !/^[A-Z]{2}$/.test(country) || ['XX', 'T1'].includes(country)) return null;
    // Only this verified request's country is written; clients cannot supply a country or user ID.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error: updateError } = await supabaseAdmin.from('accounts').update({ country }).eq('id', context.userId).is('country', null);
    if (updateError) throw updateError;
    return country;
  });