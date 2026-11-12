export type AiDirection = 'buy' | 'sell' | null;

export function aiControlSide(price: number, reference: number | null, direction: AiDirection): AiDirection {
  if (reference !== null && price >= reference * 2) return 'sell';
  if (reference !== null && price <= reference * 0.5) return 'buy';
  return direction;
}

export function aiControlPriceAllowed(price: number, reference: number | null) {
  return reference === null || (price >= reference * 0.5 && price <= reference * 2);
}

export function aiFillAllowed(price: number, reference: number | null, buyerIsAi: boolean, sellerIsAi: boolean) {
  return !(buyerIsAi || sellerIsAi) || aiControlPriceAllowed(price, reference);
}

export function validAiReference(price: number) {
  return Number.isFinite(price) && price >= 0.0002;
}