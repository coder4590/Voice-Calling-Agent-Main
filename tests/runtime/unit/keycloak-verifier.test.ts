import { describe, expect, it } from "vitest";
import { verifyKeycloakToken } from "../../../src/auth/keycloak/verifier";

describe("Keycloak token verifier", () => {
  it("rejects an invalid token", async () => {
    await expect(
      verifyKeycloakToken("this-is-not-a-valid-jwt")
    ).rejects.toThrow();
  });
});