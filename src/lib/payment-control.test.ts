import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0050_payment_availability_control.sql", "utf8");

describe("payment availability control", () => {
  it("starts with payments disabled", () => {
    expect(migration).toContain("VALUES ('payments_enabled', false)");
  });

  it("does not expose the setting table to players", () => {
    expect(migration).toContain(
      "REVOKE ALL ON TABLE public.app_settings FROM PUBLIC, anon, authenticated",
    );
  });
});
