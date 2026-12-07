import { describe, expect, it } from 'vitest';
import { activePremiumPlan, leveragedValue, liquidationPrice, PLAN_BENEFITS } from './premium-rules';
import { PAYAPP_PLANS } from './payapp';

describe('paid versions', () => {
  it('charges 3000 KRW for Pro', () => expect(PAYAPP_PLANS.pro.amount).toBe(3000));
  it('charges 15000 KRW for Pro+', () => expect(PAYAPP_PLANS.pro_plus.amount).toBe(15000));
  it('pays Pro 5% daily on holdings', () => expect(1000 * PLAN_BENEFITS.pro.dividend).toBe(50));
  it('pays Pro+ 10% daily on holdings', () => expect(1000 * PLAN_BENEFITS.pro_plus.dividend).toBe(100));
  it('gives Pro x2 and x3', () => expect(PLAN_BENEFITS.pro.multipliers).toEqual([2, 3]));
  it('adds x5, x10 and inverse x-1 for Pro+', () => expect(PLAN_BENEFITS.pro_plus.multipliers).toEqual([2, 3, 5, 10, -1]));
  it('expires paid access at its deadline', () => expect(activePremiumPlan('pro_plus','2026-12-07T00:00:00Z',false,Date.parse('2026-12-07T00:00:00Z'))).toBe('free'));
  it('gives administrators all paid features free', () => expect(activePremiumPlan('free',null,true)).toBe('pro_plus'));
  it('x2 doubles returns on the deposited game cash', () => expect(leveragedValue(100,2,100,110)).toBeCloseTo(120));
  it('inverse earns on a falling price', () => expect(leveragedValue(100,-1,100,90)).toBeCloseTo(110));
  it('liquidates at zero without debt', () => expect(leveragedValue(100,10,100,85)).toBe(0));
  it('x10 liquidation starts at a 10% fall', () => expect(liquidationPrice(100,10)).toBe(90));
  it('inverse liquidates at a 100% increase', () => expect(liquidationPrice(100,-1)).toBe(200));
});