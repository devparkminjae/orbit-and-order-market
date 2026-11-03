import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/news-cleanup")({
  staticData: { sitemap: false },
  server: { handlers: { POST: async ({ request }) => {
    const failure = await authenticateCronRequest(request);
    if (failure) return failure;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("news").delete().lte("created_at", new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString());
    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ ok: true });
  } } },
});