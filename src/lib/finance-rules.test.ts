import { expect, it } from 'vitest';
import { affordableBuyQuantity, aiTickParticipant, buyerFee, feeSplit, transferKind, validDonation } from './finance-rules';
it('only the buyer pays 0.1% of executed value', () => { expect(buyerFee(10000)).toBe(10); expect(buyerFee(0)).toBe(0); });
it('90% of the fee goes to administrator and 10% to stock manager', () => { expect(feeSplit(10000)).toEqual({ fee: 10, administrator: 9, manager: 1 }); });
it('buy affordability includes the commission', () => { expect(affordableBuyQuantity(1000,10)).toBe(99); expect(affordableBuyQuantity(1001,10)).toBe(100); });
it('players can donate their available cash but cannot forge or overdraw money', () => { expect(validDonation(123.45,5000)).toBe(true); for (const n of [0,-1,5000.01,NaN,Infinity,0.001]) expect(validDonation(n,5000)).toBe(false); });
it('administrator transfers are government support; ordinary players send donations', () => { expect(transferKind(true)).toBe('government'); expect(transferKind(false)).toBe('donation'); });
it('every liquidity pair stays active while other AI work is bounded and rotating', () => {
  for (let tick=0;tick<100;tick++) {
    const active=Array.from({length:100},(_,i)=>i+1).filter(rank=>aiTickParticipant(rank,100,2,9,tick));
    expect(active).toContain(3); expect(active).toContain(4); expect(active.length).toBeLessThanOrEqual(16);
  }
  expect(Array.from({length:100},(_,tick)=>aiTickParticipant(99,100,1,9,tick)).some(Boolean)).toBe(true);
});