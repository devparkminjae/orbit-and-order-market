import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_LIFETIME_MS = 30 * 60 * 1000;

function digest(value: string) {
  return createHash("sha256").update(value, "utf8").digest();
}

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function technicalConsolePasswordMatches(provided: string, configured: string) {
  return timingSafeEqual(digest(provided), digest(configured));
}

export function issueTechnicalConsoleToken(userId: string, secret: string, now = Date.now()) {
  const expiresAt = now + TOKEN_LIFETIME_MS;
  const payload = `${userId}.${expiresAt}`;
  return {
    accessToken: `${payload}.${signature(payload, secret)}`,
    expiresAt: new Date(expiresAt).toISOString(),
  };
}

export function verifyTechnicalConsoleToken(
  accessToken: string,
  userId: string,
  secret: string,
  now = Date.now(),
) {
  const match = /^([0-9a-f-]{36})\.(\d{13})\.([0-9a-f]{64})$/.exec(accessToken);
  if (!match || match[1] !== userId) return false;
  const expiresAt = Number(match[2]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;
  const payload = `${match[1]}.${match[2]}`;
  return timingSafeEqual(
    Buffer.from(match[3], "hex"),
    Buffer.from(signature(payload, secret), "hex"),
  );
}
