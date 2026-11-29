-- Remove the temporary 1,000 KRW developer checkout price.
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS payments_amount_krw_check;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_amount_krw_check
  CHECK (amount_krw IN (3000, 15000));
