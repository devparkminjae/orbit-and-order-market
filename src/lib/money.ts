export const CURRENCIES = ["USD", "KRW", "JPY", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

// Display-only conversion from USD (approximate fixed rates).
export const RATES: Record<Currency, number> = { USD: 1, KRW: 1380, JPY: 150, EUR: 0.92 };
const SYMBOL: Record<Currency, string> = { USD: "$", KRW: "₩", JPY: "¥", EUR: "€" };

export function fmtMoney(usd: number, cur: Currency) {
  const v = usd * RATES[cur];
  const digits = cur === "KRW" || cur === "JPY" ? (Math.abs(v) < 100 ? 2 : 0) : Math.abs(v) < 10 ? 4 : 2;
  return SYMBOL[cur] + v.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtNum(n: number) {
  return n.toLocaleString();
}

// Names may be any language; auth needs an email, so derive a deterministic one.
export function nameToEmail(name: string) {
  const bytes = new TextEncoder().encode(name.trim().normalize("NFC").toLowerCase());
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `u${hex}@players.sisc.app`;
}
// Auth requires 6+ chars; pad so short PINs (e.g. 4 digits) work.
export function toAuthPassword(pw: string) {
  return `${pw}#sisc-pw`;
}
