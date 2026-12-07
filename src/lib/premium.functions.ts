import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const positionSchema = z.object({
  id: z.string(), stock_id: z.string(), stock_name: z.string(), margin: z.coerce.number(),
  multiplier: z.number(), entry_price: z.coerce.number(), last_price: z.coerce.number(),
  state: z.enum(['open','closed','liquidated']), value: z.coerce.number(),
  created_at: z.string(), closed_at: z.string().nullable(), payout: z.coerce.number().nullable(),
});
const statusSchema = z.object({
  plan: z.enum(['free','pro','pro_plus']), expires_at: z.string().nullable(), administrator: z.boolean(),
  dividend_total: z.coerce.number(),
  dividends: z.array(z.object({ dividend_date: z.string(), plan: z.string(), stock_value: z.coerce.number(), rate: z.coerce.number(), amount: z.coerce.number() })),
  positions: z.array(positionSchema),
});
export type PremiumStatus = z.infer<typeof statusSchema>;

export const getPremiumStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc('premium_status');
    if (error) throw error;
    return statusSchema.parse(data);
  });

export const openLeveragedPosition = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ stock: z.string().uuid(), margin: z.number().finite().min(.01), multiplier: z.union([z.literal(2),z.literal(3),z.literal(5),z.literal(10),z.literal(-1)]) }).parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc('open_leveraged_position', { p_stock: data.stock, p_margin: data.margin, p_multiplier: data.multiplier });
    if (result.error) throw result.error;
    return { id: result.data };
  });

export const closeLeveragedPosition = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ position: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc('close_leveraged_position', { p_position: data.position });
    if (result.error) throw result.error;
    return { payout: Number(result.data) };
  });

export const getPaymentHistory = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const result = await context.supabase.from('payments').select('id,plan,amount_krw,state,created_at,entitlement_ends_at').eq('user_id',context.userId).order('created_at',{ascending:false}).limit(20);
    if (result.error) throw result.error;
    return result.data;
  });