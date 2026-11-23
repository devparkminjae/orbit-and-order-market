import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { verifyAdminRole } from './admin-access';

export const getAdminAccess = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => ({
    userId: context.userId,
    allowed: await verifyAdminRole(() => context.supabase.rpc('is_admin', { _uid: context.userId })),
  }));

/** No administrator panel data leaves the server before verifying the caller. */
export const getAdminPanelData = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const allowed = await verifyAdminRole(() => context.supabase.rpc('is_admin', { _uid: context.userId }));
    if (!allowed) throw new Error('Forbidden');
    const { data, error } = await context.supabase.from('news')
      .select('id, title').order('created_at', { ascending: false }).limit(50);
    if (error) throw error;
    return { userId: context.userId, news: data ?? [] };
  });