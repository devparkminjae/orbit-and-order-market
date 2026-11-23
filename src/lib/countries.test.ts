import { describe, expect, it } from "vitest";
import { COUNTRY_CODES, regionName } from "./countries";

describe("country market list", () => {
  it("stores only two-letter uppercase codes", () => {
    for (const code of COUNTRY_CODES) expect(code).toMatch(/^[A-Z]{2}$/);
  });
  it("lists each country once", () => {
    expect(new Set(COUNTRY_CODES).size).toBe(COUNTRY_CODES.length);
  });
  it("names countries in the player's own language", () => {
    expect(regionName("KR", "ko")).toBe("대한민국");
    expect(regionName("DE", "en")).toBe("Germany");
    expect(regionName("JP", "ja")).toBe("日本");
  });
  it("falls back to the code when a name is unavailable", () => {
    expect(regionName("ZZ", "en")).toBe("ZZ");
  });
});
