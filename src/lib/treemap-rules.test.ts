import { describe, expect, it } from "vitest";
import { canSaveTreemap } from "./treemap-rules";

describe("shared treemap editing", () => {
  it("allows an administrator to save selected stocks", () => {
    expect(canSaveTreemap(true, "DWIMS", ["a", "b"])).toBe(true);
  });
  it("never allows an ordinary player to save constituent changes", () => {
    expect(canSaveTreemap(false, "DWIMS", ["a", "b"])).toBe(false);
  });
  it("restricts creating or changing treemap names to administrators", () => {
    expect(canSaveTreemap(false, "New market name", ["a"])).toBe(false);
    expect(canSaveTreemap(true, "New market name", ["a"])).toBe(true);
  });
  it("requires a name and at least one unique constituent", () => {
    expect(canSaveTreemap(true, "", ["a"])).toBe(false);
    expect(canSaveTreemap(true, "DWIMS", [])).toBe(false);
    expect(canSaveTreemap(true, "DWIMS", ["a", "a"])).toBe(false);
  });
});