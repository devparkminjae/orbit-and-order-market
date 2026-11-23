import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getAdminAccess } from '@/lib/admin.functions';

/** Account fields and browser storage are never authority for administrator UI. */
export function useAdminAccess(userId: string) {
  const check = useServerFn(getAdminAccess);
  const access = useQuery({
    queryKey: ['serverAdminAccess', userId],
    queryFn: () => check(),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchInterval: 30_000,
    refetchOnWindowFocus: 'always',
  });
  return !access.isError && access.data?.userId === userId && access.data.allowed === true;
}