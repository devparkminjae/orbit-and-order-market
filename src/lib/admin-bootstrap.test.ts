import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync(
  "drizzle/migrations/0043_bootstrap_admin_two.sql",
  "utf8",
);

describe("administrator bootstrap", () => {
  it("grants the administrator role to new 관리자2 accounts", () => {
    expect(migration).toContain("IF uname = '관리자2'");
    expect(migration).toContain("VALUES (new.id, 'admin')");
  });

  it("backfills an existing 관리자2 account", () => {
    expect(migration).toContain("WHERE username = '관리자2'");
    expect(migration).toContain("ON CONFLICT DO NOTHING");
  });
});
