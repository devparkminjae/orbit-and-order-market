import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0047_stop_name_based_admin_grant.sql", "utf8");
const serverAccess = readFileSync("src/lib/admin.functions.ts", "utf8");
const getAdminAccessOnly = serverAccess.slice(
  serverAccess.indexOf("export const getAdminAccess"),
  serverAccess.indexOf("export const getAdminPanelData"),
);

describe("administrator role is never derived from a chosen name", () => {
  it("sign-up creates only a player account", () => {
    expect(migration).toContain("INSERT INTO public.accounts (id, username)");
    expect(migration).not.toContain("user_roles");
    expect(migration).not.toContain("'admin'");
  });

  it("the server access check never writes roles or compares names", () => {
    expect(getAdminAccessOnly).not.toContain("upsert");
    expect(getAdminAccessOnly).not.toContain("supabaseAdmin");
    expect(getAdminAccessOnly).not.toContain("username");
  });
});
