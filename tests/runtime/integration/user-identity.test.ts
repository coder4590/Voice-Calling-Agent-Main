import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { findUserByKeycloakSubject } from "../../../src/auth/user-identity";

describe("User identity mapping", () => {
  it("finds a user by Keycloak subject", async () => {
    const keycloakSubject = "test-keycloak-subject";

    const inserted = await db.query(
      `
        INSERT INTO users (
          email,
          full_name,
          keycloak_subject
        )
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        `identity-${Date.now()}@devetroon.local`,
        "Identity Test User",
        keycloakSubject,
      ]
    );

    const user = await findUserByKeycloakSubject(keycloakSubject);

    expect(user).not.toBeNull();
    expect(user?.id).toBe(inserted.rows[0].id);
    expect(user?.keycloak_subject).toBe(keycloakSubject);
    expect(user?.email).toContain("identity-");

    await db.query(
      `DELETE FROM users WHERE keycloak_subject = $1`,
      [keycloakSubject]
    );
  });
});