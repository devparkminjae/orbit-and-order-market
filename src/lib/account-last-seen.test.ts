import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0058_account_last_seen.sql", "utf8");
const route = readFileSync("src/routes/index.tsx", "utf8");
const technicalAccess = readFileSync("src/lib/technical-admin.functions.ts", "utf8");

describe("account last-seen tracking", () => {
  it("records only the authenticated player's own visit with a write throttle", () => {
    expect(migration).toContain("v_user_id uuid := auth.uid()");
    expect(migration).toContain("WHERE id = v_user_id");
    expect(migration).toContain("interval '5 minutes'");
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.record_account_visit() TO authenticated",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.record_account_visit() FROM PUBLIC, anon",
    );
  });

  it("records authenticated app visits and includes the timestamp in technical account reads", () => {
    expect(route).toContain('supabase.rpc("record_account_visit")');
    expect(route).toContain("15 * 60 * 1000");
    expect(technicalAccess).toContain("last_seen_at");
  });
});
