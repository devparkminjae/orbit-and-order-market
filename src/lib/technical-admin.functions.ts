import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { nameToEmail } from "@/lib/money";

const consolePasswordInput = z.object({ password: z.string().min(1).max(128) });
const consoleAccessInput = z.object({ accessToken: z.string().min(1).max(512) });
const technicalActionInput = consoleAccessInput.extend(consolePasswordInput.shape);
const targetUserInput = technicalActionInput.extend({ userId: z.string().uuid() });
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

function recordFailedPassword(userId: string, now: number) {
  const current = failedUnlocks.get(userId);
  failedUnlocks.set(userId, {
    count: (current?.count ?? 0) + 1,
    resetAt: current?.resetAt && current.resetAt > now ? current.resetAt : now + 5 * 60 * 1000,
  });
}

function assertPasswordAttemptAllowed(userId: string, now: number) {
  const attempt = failedUnlocks.get(userId);
  if (attempt && attempt.resetAt > now && attempt.count >= 5) {
    throw new Error("입력 횟수를 초과했습니다. 5분 뒤 다시 시도해 주세요.");
  }
  if (attempt && attempt.resetAt <= now) failedUnlocks.delete(userId);
}

async function requireTechnicalActionPassword(
  context: Parameters<typeof requireTechnicalAdmin>[0],
  accessToken: string,
  password: string,
) {
  await requireTechnicalConsoleAccess(context, accessToken);
  const now = Date.now();
  assertPasswordAttemptAllowed(context.userId, now);
  const { technicalConsolePasswordMatches } = await import("./technical-console-auth.server");
  if (!technicalConsolePasswordMatches(password, configuredConsolePassword())) {
    recordFailedPassword(context.userId, now);
    throw new Error("기술 관리자 비밀번호가 맞지 않습니다.");
  }
  failedUnlocks.delete(context.userId);
}

async function getManagedAccount(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("accounts")
    .select("id, username, cash, currency, blocked_until, blocked_reason")
    .eq("id", userId)
    .eq("is_bot", false)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("사용자를 찾을 수 없습니다.");
  return data;
}

async function writeTechnicalAudit(
  actorId: string,
  targetUserId: string,
  action: "set_cash" | "set_holding" | "block_user" | "unblock_user" | "impersonate_user",
  details: Record<string, string | number | boolean | null>,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("technical_admin_audit_log").insert({
    actor_id: actorId,
    target_user_id: targetUserId,
    action,
    details,
  });
  if (error) throw new Error("관리 작업 기록을 저장하지 못했습니다.");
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
    assertPasswordAttemptAllowed(context.userId, now);

    const secret = configuredConsolePassword();
    const { issueTechnicalConsoleToken, technicalConsolePasswordMatches } =
      await import("./technical-console-auth.server");
    if (!technicalConsolePasswordMatches(data.password, secret)) {
      recordFailedPassword(context.userId, now);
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
      .select(
        "id, username, cash, currency, country, plan, plan_expires_at, created_at, blocked_until, blocked_reason, last_seen_at",
        {
          count: "exact",
        },
      )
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

export const getTechnicalAccountAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(consoleAccessInput.extend({ userId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    await requireTechnicalConsoleAccess(context, data.accessToken);
    const account = await getManagedAccount(data.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: holdings, error: holdingsError }, { data: stocks, error: stocksError }] =
      await Promise.all([
        supabaseAdmin.from("holdings").select("stock_id, qty, avg_cost").eq("user_id", data.userId),
        supabaseAdmin
          .from("stocks")
          .select("id, symbol, name, last_price, delisted")
          .order("symbol")
          .limit(500),
      ]);
    if (holdingsError || stocksError) throw new Error("사용자 재산 정보를 불러오지 못했습니다.");
    const holdingByStock = new Map((holdings ?? []).map((holding) => [holding.stock_id, holding]));
    return {
      account,
      stocks: (stocks ?? []).map((stock) => ({
        ...stock,
        qty: Number(holdingByStock.get(stock.id)?.qty ?? 0),
        avgCost: Number(holdingByStock.get(stock.id)?.avg_cost ?? 0),
      })),
    };
  });

export const setTechnicalAccountCash = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    targetUserInput.extend({ cash: z.number().finite().min(0).max(1_000_000_000_000_000) }),
  )
  .handler(async ({ data, context }) => {
    await requireTechnicalActionPassword(context, data.accessToken, data.password);
    const account = await getManagedAccount(data.userId);
    const cash = Math.round(data.cash * 10_000) / 10_000;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("accounts")
      .update({ cash })
      .eq("id", data.userId)
      .eq("is_bot", false)
      .select("cash")
      .single();
    if (error) throw new Error("현금 잔액을 변경하지 못했습니다.");
    await writeTechnicalAudit(context.userId, data.userId, "set_cash", {
      previous_cash: Number(account.cash),
      cash: Number(updated.cash),
    });
    return { cash: Number(updated.cash) };
  });

export const setTechnicalAccountHolding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    targetUserInput.extend({
      stockId: z.string().uuid(),
      qty: z.number().int().min(0).max(9_000_000_000_000_000),
    }),
  )
  .handler(async ({ data, context }) => {
    await requireTechnicalActionPassword(context, data.accessToken, data.password);
    await getManagedAccount(data.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: stock, error: stockError }, { data: existing, error: existingError }] =
      await Promise.all([
        supabaseAdmin
          .from("stocks")
          .select("id, symbol, last_price")
          .eq("id", data.stockId)
          .maybeSingle(),
        supabaseAdmin
          .from("holdings")
          .select("qty, avg_cost")
          .eq("user_id", data.userId)
          .eq("stock_id", data.stockId)
          .maybeSingle(),
      ]);
    if (stockError || existingError) throw new Error("보유 주식 정보를 확인하지 못했습니다.");
    if (!stock) throw new Error("종목을 찾을 수 없습니다.");
    const { error } = await supabaseAdmin.from("holdings").upsert(
      {
        user_id: data.userId,
        stock_id: data.stockId,
        qty: data.qty,
        avg_cost: existing?.avg_cost ?? stock.last_price,
      },
      { onConflict: "user_id,stock_id" },
    );
    if (error) throw new Error("보유 주식 수량을 변경하지 못했습니다.");
    await writeTechnicalAudit(context.userId, data.userId, "set_holding", {
      stock_id: data.stockId,
      symbol: stock.symbol,
      previous_qty: Number(existing?.qty ?? 0),
      qty: data.qty,
    });
    return { stockId: data.stockId, qty: data.qty };
  });

export const blockTechnicalAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    targetUserInput.extend({
      blockedUntil: z.string().datetime({ offset: true }),
      reason: z.string().trim().max(200),
    }),
  )
  .handler(async ({ data, context }) => {
    await requireTechnicalActionPassword(context, data.accessToken, data.password);
    if (data.userId === context.userId)
      throw new Error("현재 기술 관리자 계정은 차단할 수 없습니다.");
    await getManagedAccount(data.userId);
    const now = Date.now();
    const blockedUntil = new Date(data.blockedUntil);
    const durationSeconds = Math.ceil((blockedUntil.getTime() - now) / 1000);
    if (durationSeconds < 300) throw new Error("차단 종료 시각은 지금부터 5분 이후여야 합니다.");
    if (durationSeconds > 10 * 365 * 24 * 60 * 60) throw new Error("차단 기간은 최대 10년입니다.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: `${durationSeconds}s`,
    });
    if (authError) throw new Error("로그인 차단을 적용하지 못했습니다.");
    const { error } = await supabaseAdmin
      .from("accounts")
      .update({ blocked_until: blockedUntil.toISOString(), blocked_reason: data.reason || null })
      .eq("id", data.userId)
      .eq("is_bot", false);
    if (error) {
      await supabaseAdmin.auth.admin.updateUserById(data.userId, { ban_duration: "none" });
      throw new Error("차단 상태를 저장하지 못했습니다.");
    }
    await writeTechnicalAudit(context.userId, data.userId, "block_user", {
      blocked_until: blockedUntil.toISOString(),
      reason: data.reason || null,
    });
    return { blockedUntil: blockedUntil.toISOString(), blockedReason: data.reason || null };
  });

export const unblockTechnicalAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(targetUserInput)
  .handler(async ({ data, context }) => {
    await requireTechnicalActionPassword(context, data.accessToken, data.password);
    await getManagedAccount(data.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: "none",
    });
    if (authError) throw new Error("로그인 차단을 해제하지 못했습니다.");
    const { error } = await supabaseAdmin
      .from("accounts")
      .update({ blocked_until: null, blocked_reason: null })
      .eq("id", data.userId)
      .eq("is_bot", false);
    if (error) throw new Error("차단 상태를 저장하지 못했습니다.");
    await writeTechnicalAudit(context.userId, data.userId, "unblock_user", {});
    return { blockedUntil: null, blockedReason: null };
  });

export const createTechnicalImpersonation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(targetUserInput)
  .handler(async ({ data, context }) => {
    await requireTechnicalActionPassword(context, data.accessToken, data.password);
    if (data.userId === context.userId) throw new Error("이미 이 계정으로 로그인되어 있습니다.");
    const account = await getManagedAccount(data.userId);
    if (account.blocked_until && new Date(account.blocked_until).getTime() > Date.now()) {
      throw new Error("차단 중인 사용자로는 로그인할 수 없습니다.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: nameToEmail(account.username),
    });
    const tokenHash = link?.properties?.hashed_token;
    if (error || !tokenHash) throw new Error("사용자 전환용 로그인을 만들지 못했습니다.");
    await writeTechnicalAudit(context.userId, data.userId, "impersonate_user", {});
    return { tokenHash, username: account.username };
  });
