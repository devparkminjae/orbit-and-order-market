import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const consolePasswordInput = z.object({ password: z.string().min(1).max(128) });
const consoleAccessInput = z.object({ accessToken: z.string().min(1).max(512) });
const failedUnlocks = new Map<string, { count: number; resetAt: number }>();

async function requireTechnicalAdmin(context: {
  userId: string;
  supabase: {
    from: (
      table: "user_roles",
    ) => ReturnType<typeof import("@/integrations/supabase/client").supabase.from>;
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

function configuredConsolePassword() {
  const password = process.env["TECHNICAL_ADMIN_PASSWORD"];
  if (!password || password.length < 12) {
    throw new Error("12자 이상의 기술 설정 비밀번호를 환경변수에 등록해 주세요.");
  }
  return password;
}

async function requireTechnicalConsoleAccess(
  context: Parameters<typeof requireTechnicalAdmin>[0],
  accessToken: string,
) {
  await requireTechnicalAdmin(context);
  const { verifyTechnicalConsoleToken } = await import("./technical-console-auth.server");
  if (!verifyTechnicalConsoleToken(accessToken, context.userId, configuredConsolePassword())) {
    throw new Error("기술 설정 잠금이 만료되었습니다. 다시 잠금을 해제해 주세요.");
  }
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

export const unlockTechnicalConsole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(consolePasswordInput)
  .handler(async ({ context, data }) => {
    await requireTechnicalAdmin(context);
    const now = Date.now();
    const attempt = failedUnlocks.get(context.userId);
    if (attempt && attempt.resetAt > now && attempt.count >= 5) {
      throw new Error("입력 횟수를 초과했습니다. 5분 뒤 다시 시도해 주세요.");
    }
    if (attempt && attempt.resetAt <= now) failedUnlocks.delete(context.userId);

    const secret = configuredConsolePassword();
    const { issueTechnicalConsoleToken, technicalConsolePasswordMatches } =
      await import("./technical-console-auth.server");
    if (!technicalConsolePasswordMatches(data.password, secret)) {
      const current = failedUnlocks.get(context.userId);
      failedUnlocks.set(context.userId, {
        count: (current?.count ?? 0) + 1,
        resetAt: current?.resetAt ?? now + 5 * 60 * 1000,
      });
      throw new Error("기술 관리자 비밀번호가 맞지 않습니다.");
    }

    failedUnlocks.delete(context.userId);
    return issueTechnicalConsoleToken(context.userId, secret);
  });

export const getTechnicalSystemStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(consoleAccessInput)
  .handler(async ({ context, data: input }) => {
    await requireTechnicalConsoleAccess(context, input.accessToken);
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
      siteUrlMode: process.env["PAYAPP_SITE_URL"] ? ("fixed" as const) : ("request" as const),
      feedbackPath: "/api/public/payapp/feedback",
      checkedAt: new Date().toISOString(),
    };
  });

export const setTechnicalPaymentAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(consoleAccessInput.extend({ enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    await requireTechnicalConsoleAccess(context, data.accessToken);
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

export const listTechnicalAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    consoleAccessInput.extend({
      search: z.string().trim().max(100),
      page: z.number().int().min(0).max(10_000),
    }),
  )
  .handler(async ({ data, context }) => {
    await requireTechnicalConsoleAccess(context, data.accessToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const pattern = data.search.replace(/[\\%_]/g, "\\$&");
    let query = supabaseAdmin
      .from("accounts")
      .select("id, username, cash, currency, country, plan, plan_expires_at, created_at", {
        count: "exact",
      })
      .eq("is_bot", false);
    if (pattern) query = query.ilike("username", `%${pattern}%`);
    const {
      data: accounts,
      error,
      count,
    } = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(data.page * 25, data.page * 25 + 24);
    if (error) throw new Error("사용자 DB를 조회하지 못했습니다.");

    const ids = (accounts ?? []).map((account) => account.id);
    const roles = ids.length
      ? await supabaseAdmin.from("user_roles").select("user_id, role").in("user_id", ids)
      : { data: [], error: null };
    if (roles.error) throw new Error("사용자 역할을 조회하지 못했습니다.");
    const rolesByUser = new Map<string, string[]>();
    for (const role of roles.data ?? []) {
      rolesByUser.set(role.user_id, [...(rolesByUser.get(role.user_id) ?? []), role.role]);
    }

    return {
      total: count ?? 0,
      accounts: (accounts ?? []).map((account) => ({
        ...account,
        roles: rolesByUser.get(account.id) ?? [],
      })),
    };
  });
