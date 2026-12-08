import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sha256 } from './payapp';

const mocks=vi.hoisted(() => ({ rpc: vi.fn(), maybeSingle: vi.fn() }));
vi.mock('@/integrations/supabase/client.server',() => ({ supabaseAdmin: {
  rpc: mocks.rpc,
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
} }));
import { handlePayAppFeedback } from './payapp-feedback.server';

async function feedback(overrides: Record<string,string> = {}) {
  const responsedate='20261207000000';
  const body=new URLSearchParams({ userid:'test-seller',linkkey:'test-link-key',linkval:'test-link-value',responsedate,
    hash:await sha256(`test-seller${responsedate}test-request-key`),var1:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',var2:'pro',mul_no:'test-payment',price:'3000',pay_state:'4',...overrides });
  return handlePayAppFeedback(new Request('https://example.test/api/public/payapp/feedback',{ method:'POST',body }));
}

describe('PayApp confirmed entitlements',() => {
  beforeEach(() => {
    vi.stubEnv('PAYAPP_USER_ID','test-seller');vi.stubEnv('PAYAPP_LINK_KEY','test-link-key');vi.stubEnv('PAYAPP_LINK_VALUE','test-link-value');vi.stubEnv('PAYAPP_REQUEST_KEY','test-request-key');
    mocks.rpc.mockReset().mockResolvedValue({ error:null });mocks.maybeSingle.mockReset().mockResolvedValue({ data:{ plan:'pro',amount_krw:3000 },error:null });
  });
  afterEach(() => vi.unstubAllEnvs());
  it('rejects an unsigned request without granting benefits',async () => { expect((await feedback({hash:'forged'})).status).toBe(401);expect(mocks.rpc).not.toHaveBeenCalled(); });
  it('requires the exact 3000 KRW Pro price',async () => { expect((await feedback({price:'2999'})).status).toBe(401);expect(mocks.rpc).not.toHaveBeenCalled(); });
  it('binds the paid product to the original payment',async () => { mocks.maybeSingle.mockResolvedValue({data:{plan:'pro_plus',amount_krw:15000},error:null});expect((await feedback()).status).toBe(401);expect(mocks.rpc).not.toHaveBeenCalled(); });
  it('grants a verified paid receipt through the protected transaction',async () => { expect((await feedback()).status).toBe(200);expect(mocks.rpc).toHaveBeenCalledWith('apply_payapp_feedback',{p_payment:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',p_mul_no:'test-payment',p_state:'paid'}); });
  it('routes a verified cancellation through the same transaction',async () => { expect((await feedback({pay_state:'8'})).status).toBe(200);expect(mocks.rpc).toHaveBeenCalledWith('apply_payapp_feedback',expect.objectContaining({p_state:'cancelled'})); });
});