export type PremiumPlan = 'free' | 'pro' | 'pro_plus';
export const PLAN_BENEFITS = {
  free: { dividend: 0, multipliers: [] as number[] },
  pro: { dividend: 0.05, multipliers: [2, 3] },
  pro_plus: { dividend: 0.10, multipliers: [2, 3, 5, 10, -1] },
} as const;

export function activePremiumPlan(plan: string, expires: string | null, admin = false, now = Date.now()): PremiumPlan {
  if (admin) return 'pro_plus';
  if (!expires || new Date(expires).getTime() <= now) return 'free';
  return plan === 'pro' || plan === 'pro_plus' ? plan : 'free';
}

export function leveragedValue(margin: number, multiplier: number, entry: number, current: number) {
  if (entry <= 0 || ![margin, multiplier, entry, current].every(Number.isFinite)) return 0;
  return Math.max(0, margin * (1 + multiplier * (current / entry - 1)));
}

export function liquidationPrice(entry: number, multiplier: number) {
  return multiplier === 0 ? 0 : entry * (1 - 1 / multiplier);
}