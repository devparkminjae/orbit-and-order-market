import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getPremiumStatus } from '@/lib/premium.functions';

export function usePremiumStatus(userId: string, enabled = true) {
  const load = useServerFn(getPremiumStatus);
  return useQuery({ queryKey: ['premiumStatus',userId], queryFn: () => load(), enabled: enabled && !!userId, refetchInterval: 10000, staleTime: 5000 });
}