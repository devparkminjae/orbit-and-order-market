import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeKoreanPhone, PAYAPP_PLANS, payAppRequestDate, sha256 } from "./payapp";

const paymentInput = z.object({
  plan: z.enum(["pro", "pro_plus"]),
  phone: z.string().max(30),
});

function requiredSecret(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`결제 설정이 완료되지 않았습니다: ${name}`);
  return value;
}

async function paymentsEnabled() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("app_settings")
    .select("enabled")
    .eq("key", "payments_enabled")
    .maybeSingle();
  return !error && data?.enabled === true;
}

export const getPaymentAvailability = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ enabled: await paymentsEnabled() }));

export const createPayAppPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => paymentInput.parse(data))
  .handler(async ({ data, context }) => {
    if (!(await paymentsEnabled())) throw new Error("현재 결제가 잠시 중단되었습니다.");

    const phone = normalizeKoreanPhone(data.phone);
    if (!phone) throw new Error("휴대폰 번호를 확인해 주세요.");

    const userId = requiredSecret("PAYAPP_USER_ID");
    const requestKey = requiredSecret("PAYAPP_REQUEST_KEY");
    const plan = PAYAPP_PLANS[data.plan];
    const paymentId = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const created = await supabaseAdmin.from("payments").insert({
      id: paymentId,
      user_id: context.userId,
      plan: plan.entitlement,
      amount_krw: plan.amount,
      state: "creating",
    });
    if (created.error) throw created.error;

    const request = getRequest();
    const siteUrl =
      process.env["PAYAPP_SITE_URL"]?.replace(/\/$/, "") ?? new URL(request.url).origin;
    const requestDate = payAppRequestDate();
    const hash = await sha256(`${userId}${requestDate}${requestKey}`);
    const body = new URLSearchParams({
      cmd: "payrequest",
      userid: userId,
      goodname: plan.name,
      price: String(plan.amount),
      recvphone: phone,
      smsuse: "n",
      feedbackurl: `${siteUrl}/api/public/payapp/feedback`,
      returnurl: `${siteUrl}/?payment=return`,
      var1: paymentId,
      var2: data.plan,
      openpaytype: "card,kakaopay,naverpay,applepay,payco,tosspay,rbank",
      checkretry: "y",
      skip_cstpage: "y",
      requestdate: requestDate,
      hash,
    });

    const response = await fetch("https://api.payapp.kr/oapi/v2", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    const result = new URLSearchParams(await response.text());
    const mulNo = result.get("mul_no");
    const payUrl = result.get("payurl");
    if (!response.ok || result.get("state") !== "1" || !mulNo || !payUrl) {
      await supabaseAdmin.from("payments").update({ state: "failed" }).eq("id", paymentId);
      throw new Error(result.get("errorMessage") || "결제창을 열지 못했습니다.");
    }
    const paymentUrl = new URL(payUrl);
    if (paymentUrl.protocol !== 'https:' || !(paymentUrl.hostname === 'payapp.kr' || paymentUrl.hostname.endsWith('.payapp.kr'))) {
      await supabaseAdmin.from('payments').update({ state: 'failed' }).eq('id',paymentId).eq('state','creating');
      throw new Error('결제창 주소를 확인하지 못했습니다.');
    }

    const updated = await supabaseAdmin
      .from("payments")
      .update({ state: "requested", payapp_mul_no: mulNo })
      .eq("id", paymentId)
      .eq("state", "creating");
    if (updated.error) throw updated.error;
    return { payUrl };
  });
