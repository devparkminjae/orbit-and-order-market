import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** RLS exposes only the signed-in user's protected role rows to the browser. */
export function useAdminAccess(userId: string) {
  const access = useQuery({
    queryKey: ['adminAccess', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .eq('role', 'admin')
        .maybeSingle();
      if (error) throw error;
      return data?.role === 'admin';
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
