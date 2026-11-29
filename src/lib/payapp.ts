export const PAYAPP_PLANS = {
  pro: { name: "SISC PRO 30일 이용권", amount: 3_000, entitlement: "pro" },
  pro_plus: { name: "SISC PRO+ 30일 이용권", amount: 15_000, entitlement: "pro_plus" },
  // Temporary developer checkout product. Remove it with the matching UI and DB migration.
  pro_plus_test: {
    name: "SISC PRO+ 개발자 테스트 30일 이용권",
    amount: 1_000,
    entitlement: "pro_plus",
  },
} as const;

export type PayAppPlan = keyof typeof PAYAPP_PLANS;

export function isPayAppPlan(value: unknown): value is PayAppPlan {
  return typeof value === "string" && value in PAYAPP_PLANS;
}

export function normalizeKoreanPhone(value: string) {
  const phone = value.replace(/\D/g, "");
  return /^01[016789]\d{7,8}$/.test(phone) ? phone : null;
}

export function payAppRequestDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value['year']}${value['month']}${value['day']}${value['hour']}${value['minute']}${value['second']}`;
}

export async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function constantTimeEqual(left: string, right: string) {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  let difference = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) difference |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return difference === 0;
}
