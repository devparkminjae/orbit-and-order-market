import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { verifyAdminRoleRecord } from './admin-access';
import { deleteManagedCompanyAs } from './admin-companies';

export const listManagedCompanies = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!await verifyAdminRoleRecord(() => context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle())) throw new Error('Forbidden');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const companies = await supabaseAdmin.from('companies').select('id,name,owner_id,stock_id').order('name');
    if (companies.error) throw new Error('Company listing failed');
    const ids = [...new Set((companies.data ?? []).map((c) => c.owner_id))];
    const owners = ids.length ? await supabaseAdmin.from('accounts').select('id,username').in('id', ids) : { data: [], error: null };
    if (owners.error) throw new Error('Company listing failed');
    const names = new Map((owners.data ?? []).map((a) => [a.id, a.username]));
    return { userId: context.userId, companies: (companies.data ?? []).map((c) => ({ id: c.id, name: c.name, owner: names.get(c.owner_id) ?? '', listed: c.stock_id !== null })) };
  });

export const deleteManagedCompany = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ companyId: z.string().uuid() }))
  .handler(async ({ context, data }) => deleteManagedCompanyAs(
    () => context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle(),
    async () => {
      const { data: deleted, error } = await context.supabase.rpc('admin_delete_company', { p_company: data.companyId });
      if (error) throw new Error('Company deletion rejected');
      const row = deleted as { logo_path?: string | null; stock_id?: string | null } | null;
      return { logoPath: row?.logo_path ?? null, stockId: row?.stock_id ?? null };
    },
    async (path) => {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      await supabaseAdmin.storage.from('company-logos').remove([path]);
    },
  ));
