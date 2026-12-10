import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "drizzle/migrations/0056_technical_system_administrator.sql",
  "utf8",
);
const access = readFileSync("src/lib/technical-admin.functions.ts", "utf8");
const controlsMigration = readFileSync(
  "drizzle/migrations/0057_technical_user_controls.sql",
  "utf8",
);
const managementUi = readFileSync("src/components/sim/TechnicalUserManagement.tsx", "utf8");

describe("technical system administrator", () => {
  it("grants the separate role to the existing 박민재 player", () => {
    expect(migration).toContain("CHECK (role IN ('admin', 'deputy', 'technical_admin'))");
    expect(migration).toContain("WHERE username = '박민재'");
    expect(migration).toContain("SELECT id, 'technical_admin'");
  });

  it("checks only the protected technical role for access", () => {
    expect(access).toContain('.eq("role", "technical_admin")');
    expect(access).not.toContain('.eq("role", "admin")');
  });

  it("protects status reads, payment changes, and account reads with the console lock", () => {
    expect(access).toContain("getTechnicalSystemStatus");
    expect(access).toContain("setTechnicalPaymentAvailability");
    expect(access).toContain("listTechnicalAccounts");
    expect(
      access.match(/await requireTechnicalConsoleAccess\(context,/g)?.length,
    ).toBeGreaterThanOrEqual(4);
    expect(access).not.toContain("requestKey:");
    expect(access).not.toContain("linkKey:");
    expect(access).not.toContain('.select("email")');
  });

  it("requires the separate password again for every user mutation", () => {
    for (const action of [
      "setTechnicalAccountCash",
      "setTechnicalAccountHolding",
      "blockTechnicalAccount",
      "unblockTechnicalAccount",
      "createTechnicalImpersonation",
    ]) {
      const actionSource = access.slice(access.indexOf(`export const ${action}`));
      expect(actionSource.slice(0, 900)).toContain("requireTechnicalActionPassword");
    }
    expect(managementUi).toContain("기술 설정이 잠금 해제된 상태여도");
    expect(managementUi).toContain('type="password"');
  });

  it("stores timed blocks and append-only technical action records", () => {
    expect(controlsMigration).toContain("ADD COLUMN blocked_until timestamptz");
    expect(controlsMigration).toContain("CREATE TABLE public.technical_admin_audit_log");
    expect(controlsMigration).toContain("REVOKE ALL ON TABLE public.technical_admin_audit_log");
    expect(access).not.toContain("차단 기간은 최대 10년입니다.");
    expect(access).not.toContain("10 * 365 * 24 * 60 * 60");
    for (const action of [
      "set_cash",
      "set_holding",
      "block_user",
      "unblock_user",
      "impersonate_user",
    ]) {
      expect(controlsMigration).toContain(`'${action}'`);
    }
  });
});
