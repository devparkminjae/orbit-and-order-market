// @refresh reset
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { getAdminAccess } from '@/lib/admin.functions';

/** RLS exposes only the signed-in user's protected role rows to the browser. */
export function useAdminAccess(userId: string) {
  const ensureAccess = useServerFn(getAdminAccess);
  const access = useQuery({
    queryKey: ['adminAccess', userId],
    enabled: !!userId,
    queryFn: async () => {
      try {
        const serverAccess = await ensureAccess();
        if (serverAccess.userId === userId && serverAccess.allowed === true) return true;
      } catch {
        // Keep the read-only checks below available if the server check is unavailable.
      }

      const [roleResult, rpcResult] = await Promise.all([
        supabase
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .eq('role', 'admin')
          .maybeSingle(),
        supabase.rpc('is_admin', { _uid: userId }),
      ]);

      if (roleResult.data?.role === 'admin' || rpcResult.data === true) return true;
      if (roleResult.error && rpcResult.error) throw roleResult.error;
      return false;
    },
    staleTime: 0,
    gcTime: 0,
    retry: 1,
    refetchInterval: 10_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  return !access.isError && access.data === true;
}
