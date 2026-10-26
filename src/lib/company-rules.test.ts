import { describe, expect, it } from 'vitest';
import { PRODUCTS, purchaseProbability, saleFraction, validListing } from './company-rules';

describe('company economic rules', () => {
  it.each([['tshirt',2],['hoodie',3],['zipup',5],['computer',150],['phone',100],['laptop',70],['car',700],['smalltruck',1000],['bigtruck',7000]])('%s has the specified USD cost', (id, cost) => {
    expect(PRODUCTS.find(p => p.id === id)?.cost).toBe(cost);
  });
  it.each([[1,1],[1.1,.95],[1.2,.9],[1.3,.8],[1.4,.6],[1.5,.3],[1.75,.15],[2,0],[3,0]])('markup %s gives purchase fraction %s', (markup, probability) => {
    expect(purchaseProbability(markup)).toBeCloseTo(probability, 8);
  });
  it('first 10% of draws sell all demand', () => { expect(saleFraction(.099, .5)).toBe(1); });
  it('next 30% of draws sell 95% of demand', () => { expect(saleFraction(.1, .5)).toBe(.95); expect(saleFraction(.399, .5)).toBe(.95); });
  it('last 60% sell 85–95% of demand', () => { expect(saleFraction(.4, 0)).toBe(.85); expect(saleFraction(.99, 1)).toBeCloseTo(.95); });
  it('listing requires at least $0.10', () => { expect(validListing(.1,100000)).toBe(true); expect(validListing(.099,100000)).toBe(false); });
  it('listing requires at least 100,000 whole shares', () => { expect(validListing(1,100000)).toBe(true); expect(validListing(1,99999)).toBe(false); expect(validListing(1,100000.5)).toBe(false); });
});