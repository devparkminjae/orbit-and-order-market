import { createFileRoute } from "@tanstack/react-router";
import { constantTimeEqual, isPayAppPlan, PAYAPP_PLANS, sha256 } from "@/lib/payapp";

function text(status: number, body: string) {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const Route = createFileRoute("/api/payapp/feedback")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const userId = process.env["PAYAPP_USER_ID"];
        const linkKey = process.env["PAYAPP_LINK_KEY"];
        const linkValue = process.env["PAYAPP_LINK_VALUE"];
        const requestKey = process.env["PAYAPP_REQUEST_KEY"];
        if (!userId || !linkKey || !linkValue || !requestKey) return text(503, "NOT CONFIGURED");

        const form = await request.formData();
        const value = (name: string) => String(form.get(name) ?? "");
        const responseDate = value("responsedate");
        const paymentId = value("var1");
        const plan = value("var2");
        const mulNo = value("mul_no");
        const amount = Number(value("price"));
        const expectedHash = await sha256(`${userId}${responseDate}${requestKey}`);
        const verified =
          constantTimeEqual(value("userid"), userId) &&
          constantTimeEqual(value("linkkey"), linkKey) &&
          constantTimeEqual(value("linkval"), linkValue) &&
          constantTimeEqual(value("hash").toLowerCase(), expectedHash);
        if (
          !verified ||
          !isPayAppPlan(plan) ||
          PAYAPP_PLANS[plan].amount !== amount ||
          !paymentId ||
          !mulNo
        ) {
          return text(401, "INVALID");
        }

        const state = value("pay_state");
        const internalState =
          state === "4"
            ? "paid"
            : ["8", "9", "32", "64"].includes(state)
              ? "cancelled"
              : "requested";
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const result = await supabaseAdmin.rpc("apply_payapp_feedback", {
          p_payment: paymentId,
          p_mul_no: mulNo,
          p_state: internalState,
        });
        if (result.error) return text(400, "INVALID PAYMENT");
        return text(200, "SUCCESS");
      },
    },
  },
});
