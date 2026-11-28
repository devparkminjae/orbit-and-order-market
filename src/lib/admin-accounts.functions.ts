import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { verifyAdminRoleRecord } from './admin-access';
import { resetManagedPassword } from './admin-accounts';

export const listManagedAccounts = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ search: z.string().trim().max(100), page: z.number().int().min(0).max(10000) }))
  .handler(async ({ context, data }) => {
    if (!await verifyAdminRoleRecord(() => context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle())) throw new Error('Forbidden');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const pattern = data.search.replace(/[\\%_]/g, '\\$&');
    let query = supabaseAdmin.from('accounts').select('id, username, cash, country, created_at', { count: 'exact' }).eq('is_bot', false);
    if (pattern) query = query.ilike('username', `%${pattern}%`);
    const { data: accounts, error, count } = await query.order('username').order('id').range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error('Account listing failed');
    const ids = (accounts ?? []).map((a) => a.id);
    const roles = ids.length ? await supabaseAdmin.from('user_roles').select('user_id,role').in('role', ['admin','deputy']).in('user_id', ids) : { data: [], error: null };
    if (roles.error) throw new Error('Account listing failed');
    const administrators = new Set((roles.data ?? []).filter(r=>r.role==='admin').map((r) => r.user_id));
    const deputies = new Set((roles.data ?? []).filter(r=>r.role==='deputy').map((r) => r.user_id));
    return { userId: context.userId, total: count ?? 0, accounts: (accounts ?? []).map((a) => ({ ...a, administrator: administrators.has(a.id), deputy: deputies.has(a.id) })) };
  });

export const setManagedDeputy = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), enabled: z.boolean() }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc('set_deputy_role', { p_user: data.userId, p_enabled: data.enabled });
    if (error) throw new Error('Permission change rejected');
    return { success: true };
  });

export const listManagedStocks = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!await verifyAdminRoleRecord(() => context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle())) throw new Error('Forbidden');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [stocks, assignments] = await Promise.all([supabaseAdmin.from('stocks').select('id,name,owner_id').order('name'), context.supabase.from('stock_managers').select('stock_id,manager_id')]);
    if (stocks.error || assignments.error) throw new Error('Stock listing failed');
    const managers = new Map((assignments.data ?? []).map(a=>[a.stock_id,a.manager_id]));
    const ids = [...new Set((stocks.data ?? []).map(s=>managers.get(s.id) ?? s.owner_id).filter((id): id is string=>Boolean(id)))];
    const names = ids.length ? await supabaseAdmin.from('accounts').select('id,username').in('id',ids) : {data: [],error:null};
    if (names.error) throw new Error('Stock listing failed');
    const nicknames = new Map((names.data ?? []).map(a=>[a.id,a.username]));
    return { userId: context.userId, stocks: (stocks.data ?? []).map(s=>({id:s.id,name:s.name,managerId:managers.get(s.id) ?? s.owner_id,managerName:nicknames.get(managers.get(s.id) ?? s.owner_id ?? '') ?? ''})) };
  });

export const assignManagedStock = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ stockId: z.string().uuid(), userId: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc('assign_stock_manager', { p_stock: data.stockId, p_user: data.userId });
    if (error) throw new Error('Stock assignment rejected');
    return { success: true };
  });

export const resetAccountPassword = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), password: z.string().min(4).max(64) }))
  .handler(async ({ context, data }) => resetManagedPassword(
    async () => {
      const { data: role, error } = await context.supabase.from('user_roles').select('role').eq('user_id', context.userId).eq('role', 'admin').maybeSingle();
      return { data: role?.role === 'admin', error };
    },
    data.password,
    async (password) => {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const account = await supabaseAdmin.from('accounts').select('id').eq('id', data.userId).eq('is_bot', false).maybeSingle();
      if (account.error || !account.data) throw new Error('Account not found');
      const { error } = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password });
      if (error) throw new Error('Password reset rejected');
    },
  ));
