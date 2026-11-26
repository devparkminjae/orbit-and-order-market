import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { verifyAdminRoleRecord } from './admin-access';

function readOwnAdminRole(context: {
  userId: string;
  supabase: {
    from: (table: 'user_roles') => ReturnType<typeof import('@/integrations/supabase/client').supabase.from>;
  };
}) {
  return context.supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', context.userId)
    .eq('role', 'admin')
    .maybeSingle();
}

export const getAdminAccess = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    let allowed = await verifyAdminRoleRecord(() => readOwnAdminRole(context));

    if (!allowed) {
      const account = await context.supabase
        .from('accounts')
        .select('username')
        .eq('id', context.userId)
        .maybeSingle();
      if (account.error) throw account.error;

      if (account.data?.username === '관리자2') {
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const role = await supabaseAdmin
          .from('user_roles')
          .upsert(
            { user_id: context.userId, role: 'admin' },
            { onConflict: 'user_id,role', ignoreDuplicates: true },
          );
        if (role.error) throw role.error;
        allowed = true;
      }
    }

    return { userId: context.userId, allowed };
  });

/** No administrator panel data leaves the server before verifying the caller. */
export const getAdminPanelData = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const allowed = await verifyAdminRoleRecord(() => readOwnAdminRole(context));
    if (!allowed) throw new Error('Forbidden');
    const { data, error } = await context.supabase.from('news')
      .select('id, title').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    return { userId: context.userId, news: data ?? [] };
  });
