ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'pro_plus')), ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz;
CREATE TABLE public.payments (id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES public.accounts(id),provider text NOT NULL DEFAULT 'payapp' CHECK(provider='payapp'),plan text NOT NULL CHECK(plan IN ('pro','pro_plus')),amount_krw integer NOT NULL CHECK(amount_krw IN (3000,15000)),state text NOT NULL DEFAULT 'creating' CHECK(state IN ('creating','requested','paid','cancelled','failed')),payapp_mul_no text UNIQUE,entitlement_starts_at timestamptz,entitlement_ends_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read their payments" ON public.payments FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX payments_user_created_idx ON public.payments(user_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.apply_payapp_feedback(p_payment uuid,p_mul_no text,p_state text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_payment public.payments; v_start timestamptz; v_end timestamptz;
BEGIN
SELECT * INTO v_payment FROM public.payments WHERE id=p_payment FOR UPDATE;
IF NOT FOUND OR v_payment.payapp_mul_no IS DISTINCT FROM p_mul_no THEN RAISE EXCEPTION 'payment_not_found'; END IF;
IF p_state='paid' AND v_payment.state<>'paid' THEN
 SELECT greatest(now(),coalesce(plan_expires_at,now())) INTO v_start FROM public.accounts WHERE id=v_payment.user_id FOR UPDATE;
 v_end:=v_start+interval '30 days';
 UPDATE public.payments SET state='paid',entitlement_starts_at=v_start,entitlement_ends_at=v_end,updated_at=now() WHERE id=p_payment;
 UPDATE public.accounts SET plan=v_payment.plan,plan_expires_at=v_end WHERE id=v_payment.user_id;
ELSIF p_state='cancelled' THEN UPDATE public.payments SET state='cancelled',updated_at=now() WHERE id=p_payment;
ELSIF p_state='requested' AND v_payment.state='creating' THEN UPDATE public.payments SET state='requested',updated_at=now() WHERE id=p_payment;
END IF;
END $$;
REVOKE ALL ON FUNCTION public.apply_payapp_feedback(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payapp_feedback(uuid,text,text) TO service_role;