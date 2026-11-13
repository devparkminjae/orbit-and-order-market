import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0036_restrict_selected_private_market_reads.sql", "utf8");

describe("selected private market access regression guards", () => {
  it("scopes base treemaps to the creator and projects only shared fields", () => {
    expect(sql).toContain('USING (created_by = (SELECT auth.uid()))');
    expect(sql).toContain('RETURNS TABLE(id uuid, name text, stock_ids uuid[])');
    expect(sql).toContain("IF auth.uid() IS NULL THEN RAISE EXCEPTION 'authentication required'");
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.shared_market_treemaps() FROM PUBLIC, anon');
    const component = readFileSync("src/components/sim/MarketTreemap.tsx", "utf8");
    expect(component).toContain('supabase.rpc("shared_market_treemaps")');
    expect(component).not.toContain('supabase.from("market_treemaps")');
  });
  it("allows uploader or published stock photos, not arbitrary bucket downloads", () => {
    expect(sql).toContain("(storage.foldername(name))[1] = auth.uid()::text");
    expect(sql).toContain("s.logo_url = 'company-logo:' || storage.objects.name");
    expect(sql).toContain("bucket_id = 'company-logos' AND auth.uid() IS NOT NULL");
  });
  it("binds every stock wealth subquery to the caller behind the owner check", () => {
    expect(sql).toContain("CASE WHEN s.owner_id=auth.uid() THEN");
    expect(sql).toContain("WHERE a.id=auth.uid()");
    expect(sql).toContain("WHERE h.user_id=auth.uid()");
    expect(sql.match(/WHERE o.user_id=auth.uid\(\)/g)).toHaveLength(2);
    expect(sql).toContain("ELSE NULL END");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.stock_info(uuid) FROM PUBLIC, anon");
    const component = readFileSync("src/components/sim/TradeApp.tsx", "utf8");
    expect(component).toContain("info.data?.ceo_net_worth != null &&");
  });
});