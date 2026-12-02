import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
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
    // Access comes only from the protected role table, never from a chosen account name.
    const allowed = await verifyAdminRoleRecord(() => readOwnAdminRole(context));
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

export const setPaymentAvailability = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ enabled: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const allowed = await verifyAdminRoleRecord(() => readOwnAdminRole(context));
    if (!allowed) throw new Error('Forbidden');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('app_settings').upsert({
      key: 'payments_enabled',
      enabled: data.enabled,
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    });
    if (error) throw error;
    return { enabled: data.enabled };
  });
