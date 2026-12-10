import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "drizzle/migrations/0056_technical_system_administrator.sql",
  "utf8",
);
const access = readFileSync("src/lib/technical-admin.functions.ts", "utf8");

describe("technical system administrator", () => {
  it("grants the separate role to the existing 박민재 player", () => {
    expect(migration).toContain("CHECK (role IN ('admin', 'deputy', 'technical_admin'))");
    expect(migration).toContain("WHERE username = '박민재'");
    expect(migration).toContain("SELECT id, 'technical_admin'");
  });

  it("checks only the protected technical role for access", () => {
    expect(access).toContain('.eq("role", "technical_admin")');
    expect(access).not.toContain("username");
    expect(access).not.toContain('.eq("role", "admin")');
  });

  it("protects both status reads and payment changes with the technical role", () => {
    expect(access).toContain("getTechnicalSystemStatus");
    expect(access).toContain("setTechnicalPaymentAvailability");
    expect(access.match(/await requireTechnicalAdmin\(context\)/g)).toHaveLength(2);
    expect(access).not.toContain("requestKey:");
    expect(access).not.toContain("linkKey:");
  });
});
