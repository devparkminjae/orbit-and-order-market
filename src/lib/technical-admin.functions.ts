import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function requireTechnicalAdmin(context: {
  userId: string;
  supabase: {
    from: (table: "user_roles") => ReturnType<typeof import("@/integrations/supabase/client").supabase.from>;
  };
}) {
  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "technical_admin")
    .maybeSingle();
  if (error) throw error;
  if (data?.role !== "technical_admin") throw new Error("Forbidden");
}

export const getTechnicalAdminAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "technical_admin")
      .maybeSingle();
    if (error) throw error;
    return { userId: context.userId, allowed: data?.role === "technical_admin" };
  });

export const getTechnicalSystemStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireTechnicalAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("app_settings")
      .select("enabled")
      .eq("key", "payments_enabled")
      .maybeSingle();

    const requiredPayAppSecrets = [
      "PAYAPP_USER_ID",
      "PAYAPP_LINK_KEY",
      "PAYAPP_LINK_VALUE",
      "PAYAPP_REQUEST_KEY",
    ];

    return {
      paymentEnabled: !error && data?.enabled === true,
      databaseReady: !error,
      payAppReady: requiredPayAppSecrets.every((name) => Boolean(process.env[name])),
      siteUrlMode: process.env["PAYAPP_SITE_URL"] ? "fixed" as const : "request" as const,
      feedbackPath: "/api/public/payapp/feedback",
      checkedAt: new Date().toISOString(),
    };
  });

export const setTechnicalPaymentAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ enabled: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    await requireTechnicalAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_settings").upsert({
      key: "payments_enabled",
      enabled: data.enabled,
      updated_at: new Date().toISOString(),
      updated_by: context.userId,
    });
    if (error) throw error;
    return { enabled: data.enabled };
  });
