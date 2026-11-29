import { describe, expect, it } from "vitest";
import {
  isPayAppPlan,
  normalizeKoreanPhone,
  PAYAPP_PLANS,
  payAppRequestDate,
  sha256,
} from "./payapp";

describe("PayApp helpers", () => {
  it("accepts only supported plans", () => {
    expect(isPayAppPlan("pro")).toBe(true);
    expect(isPayAppPlan("pro_plus")).toBe(true);
    expect(isPayAppPlan("pro_plus_test")).toBe(true);
    expect(isPayAppPlan("free")).toBe(false);
  });

  it("maps the temporary 1,000 won product to PRO+", () => {
    const testPlan = PAYAPP_PLANS.pro_plus_test;
    expect(testPlan.amount).toBe(1_000);
    expect(testPlan.entitlement).toBe("pro_plus");
  });

  it("normalizes Korean mobile numbers", () => {
    expect(normalizeKoreanPhone("010-1234-5678")).toBe("01012345678");
    expect(normalizeKoreanPhone("02-123-4567")).toBeNull();
  });

  it("formats request dates in Korea time", () => {
    expect(payAppRequestDate(new Date("2026-11-28T11:30:03Z"))).toBe("20261128203003");
  });

  it("creates a lowercase SHA-256 hash", async () => {
    expect(await sha256("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
