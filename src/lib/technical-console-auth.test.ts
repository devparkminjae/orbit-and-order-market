import { describe, expect, it } from "vitest";
import {
  issueTechnicalConsoleToken,
  technicalConsolePasswordMatches,
  verifyTechnicalConsoleToken,
} from "./technical-console-auth.server";

const userId = "81e96471-c5ea-4d13-a613-eda2ea965d3e";

describe("technical console access", () => {
  it("compares the separate console password", () => {
    expect(technicalConsolePasswordMatches("console-secret", "console-secret")).toBe(true);
    expect(technicalConsolePasswordMatches("login-password", "console-secret")).toBe(false);
  });

  it("issues a user-bound token that expires after 30 minutes", () => {
    const issued = issueTechnicalConsoleToken(userId, "console-secret", 1_800_000_000_000);
    expect(
      verifyTechnicalConsoleToken(issued.accessToken, userId, "console-secret", 1_800_000_100_000),
    ).toBe(true);
    expect(
      verifyTechnicalConsoleToken(issued.accessToken, userId, "console-secret", 1_800_001_800_000),
    ).toBe(false);
  });

  it("rejects tokens for another user, secret, or modified signature", () => {
    const issued = issueTechnicalConsoleToken(userId, "console-secret", 1_800_000_000_000);
    expect(
      verifyTechnicalConsoleToken(
        issued.accessToken,
        "11111111-1111-4111-8111-111111111111",
        "console-secret",
        1_800_000_100_000,
      ),
    ).toBe(false);
    expect(
      verifyTechnicalConsoleToken(issued.accessToken, userId, "wrong-secret", 1_800_000_100_000),
    ).toBe(false);
    const finalCharacter = issued.accessToken.endsWith("0") ? "1" : "0";
    expect(
      verifyTechnicalConsoleToken(
        `${issued.accessToken.slice(0, -1)}${finalCharacter}`,
        userId,
        "console-secret",
        1_800_000_100_000,
      ),
    ).toBe(false);
  });
});
