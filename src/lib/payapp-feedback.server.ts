import { constantTimeEqual, isPayAppPlan, PAYAPP_PLANS, sha256 } from './payapp';

const text = (status: number, body: string) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

export async function handlePayAppFeedback(request: Request) {
  const userId = process.env['PAYAPP_USER_ID'];
  const linkKey = process.env['PAYAPP_LINK_KEY'];
  const linkValue = process.env['PAYAPP_LINK_VALUE'];
  const requestKey = process.env['PAYAPP_REQUEST_KEY'];
  if (!userId || !linkKey || !linkValue || !requestKey) return text(503,'NOT CONFIGURED');
  const form = await request.formData();
  const value = (key: string) => String(form.get(key) ?? '');
  const plan = value('var2');
  const paymentId = value('var1');
  const mulNo = value('mul_no');
  const hash = await sha256(`${userId}${value('responsedate')}${requestKey}`);
  if (!constantTimeEqual(value('userid'),userId) || !constantTimeEqual(value('linkkey'),linkKey) || !constantTimeEqual(value('linkval'),linkValue) || !constantTimeEqual(value('hash').toLowerCase(),hash)
    || !isPayAppPlan(plan) || PAYAPP_PLANS[plan].amount !== Number(value('price')) || !/^[0-9a-f-]{36}$/i.test(paymentId) || !mulNo) return text(401,'INVALID');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  // Bind the provider response to the originally requested product and amount.
  const payment = await supabaseAdmin.from('payments').select('plan,amount_krw').eq('id',paymentId).maybeSingle();
  if (payment.error || payment.data?.plan !== plan || payment.data.amount_krw !== Number(value('price'))) return text(401,'INVALID PAYMENT');
  const state = value('pay_state');
  const result = await supabaseAdmin.rpc('apply_payapp_feedback', { p_payment: paymentId, p_mul_no: mulNo, p_state: state === '4' ? 'paid' : ['8','9','32','64'].includes(state) ? 'cancelled' : 'requested' });
  return result.error ? text(400,'INVALID PAYMENT') : text(200,'SUCCESS');
}