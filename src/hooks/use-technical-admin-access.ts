// @refresh reset
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getTechnicalAdminAccess } from "@/lib/technical-admin.functions";

export function useTechnicalAdminAccess(userId: string) {
  const ensureAccess = useServerFn(getTechnicalAdminAccess);
  const access = useQuery({
    queryKey: ["technicalAdminAccess", userId],
    enabled: !!userId,
    queryFn: async () => {
      try {
        const serverAccess = await ensureAccess();
        if (serverAccess.userId === userId && serverAccess.allowed === true) return true;
      } catch {
        // The protected own-role read below remains available if the server is unavailable.
      }

      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "technical_admin")
        .maybeSingle();
      if (error) throw error;
      return data?.role === "technical_admin";
    },
    staleTime: 0,
    gcTime: 0,
    retry: 1,
    refetchInterval: 10_000,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });
  return {
    allowed: !access.isError && access.data === true,
    isPending: !!userId && access.isPending,
  };
}
