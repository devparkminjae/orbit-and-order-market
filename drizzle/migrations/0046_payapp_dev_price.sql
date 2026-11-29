-- Temporary: allow the 1,000 KRW PRO+ developer checkout product.
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_amount_krw_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_amount_krw_check
  CHECK (amount_krw IN (1000, 3000, 15000));
