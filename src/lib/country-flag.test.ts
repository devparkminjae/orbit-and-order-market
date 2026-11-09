import { expect, it } from "vitest";
import { countryFlag } from "./country-flag";

it("maps detected countries to their flags", () => {
  expect(countryFlag("KR")).toBe("🇰🇷");
  expect(countryFlag("US")).toBe("🇺🇸");
  expect(countryFlag("jp")).toBe("🇯🇵");
});

it("does not guess a country when detection is unavailable", () => {
  for (const value of [null, undefined, "", "XX", "T1", "Korea"]) {
    expect(countryFlag(value)).toBe("🌐");
  }
});