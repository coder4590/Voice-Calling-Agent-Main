import { describe, expect, it } from "vitest";
import { verifyKeycloakToken } from "../../../src/auth/keycloak/verifier";

const KEYCLOAK_TOKEN = process.env.KEYCLOAK_TEST_TOKEN;

describe("Keycloak token verification", () => {
  it("verifies a real Keycloak-issued access token", async () => {
    if (!KEYCLOAK_TOKEN) {
      throw new Error(
        "KEYCLOAK_TEST_TOKEN is required for this integration test"
      );
    }

    const claims = await verifyKeycloakToken(KEYCLOAK_TOKEN);

    expect(claims.sub).toBeTruthy();
    expect(claims.email).toBe("test-user@devetroon.local");
    expect(claims.preferred_username).toBe("test-user");
    expect(claims.iss).toBe(
      "http://localhost:8080/realms/devetroon-voice"
    );
    expect(claims.aud).toBe("account");
  });
});