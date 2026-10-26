export const PRODUCTS = [
  { id: 'tshirt', category: 'clothing', cost: 2 },
  { id: 'hoodie', category: 'clothing', cost: 3 },
  { id: 'zipup', category: 'clothing', cost: 5 },
  { id: 'computer', category: 'electronics', cost: 150 },
  { id: 'phone', category: 'electronics', cost: 100 },
  { id: 'laptop', category: 'electronics', cost: 70 },
  { id: 'car', category: 'vehicles', cost: 700 },
  { id: 'smalltruck', category: 'vehicles', cost: 1000 },
  { id: 'bigtruck', category: 'vehicles', cost: 7000 },
] as const;
export type ProductId = typeof PRODUCTS[number]['id'];
export const MIN_LISTING_PRICE = 0.1;
export const MIN_LISTING_SHARES = 100000;
export function purchaseProbability(markup: number) {
  if (!Number.isFinite(markup) || markup < 1 || markup >= 2) return 0;
  const bands = [[1, 1], [1.1, .95], [1.2, .9], [1.3, .8], [1.4, .6], [1.5, .3], [2, 0]];
  for (let i = 1; i < bands.length; i++) {
    const previous = bands[i - 1]; const current = bands[i];
    if (!previous || !current) continue;
    const x1 = previous[0] ?? 0, y1 = previous[1] ?? 0;
    const x2 = current[0] ?? 0, y2 = current[1] ?? 0;
    if (markup <= x2) return y1 + (y2 - y1) * (markup - x1) / (x2 - x1);
  }
  return 0;
}
export function saleFraction(draw: number, partialDraw: number) {
  return draw < .1 ? 1 : draw < .4 ? .95 : .85 + .1 * partialDraw;
}
export function validListing(price: number, shares: number) {
  return Number.isFinite(price) && price >= MIN_LISTING_PRICE && Number.isSafeInteger(shares) && shares >= MIN_LISTING_SHARES;
}