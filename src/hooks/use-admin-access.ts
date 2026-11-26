// @refresh reset
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** RLS exposes only the signed-in user's protected role rows to the browser. */
export function useAdminAccess(userId: string) {
  const access = useQuery({
    queryKey: ['adminAccess', userId],
    queryFn: async () => {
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
    retry: false,
    refetchInterval: 10_000,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });
  return !access.isError && access.data === true;
}
