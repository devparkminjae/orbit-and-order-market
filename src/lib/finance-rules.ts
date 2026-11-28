/** In-game USD arithmetic; the database is authoritative for actual settlement. */
export const BUY_FEE_RATE = 0.001;
export function buyerFee(value: number) { return value * BUY_FEE_RATE; }
export function feeSplit(value: number) {
  const fee = buyerFee(value);
  return { fee, administrator: fee * 0.9, manager: fee * 0.1 };
}
export function affordableBuyQuantity(cash: number, price: number) {
  return Number.isFinite(cash) && Number.isFinite(price) && price > 0
    ? Math.max(0, Math.floor(cash / (price * (1 + BUY_FEE_RATE)))) : 0;
}
export function validDonation(amount: number, cash: number) {
  return Number.isFinite(amount) && amount > 0 && amount <= cash
    && Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-7;
}
export function transferKind(administrator: boolean) {
  return administrator ? 'government' : 'donation';
}
/** Every stock's liquidity pair participates; other bots rotate in groups of four. */
export function aiTickParticipant(rank: number, count: number, stockRank: number, stockCount: number, tick: number) {
  return count > 0 && stockCount > 0 && ((Math.floor((rank - 1) / 2) % stockCount) + 1 === stockRank || (rank + tick) % count < 4);
}