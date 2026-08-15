import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { findOrganizationContext } from "../../../src/auth/organization-context";

describe("Organization context", () => {
  it("finds organizations and roles for an authenticated user", async () => {
    const email = `context-${Date.now()}@devetroon.local`;

    const userResult = await db.query(
      `
        INSERT INTO users (email, full_name, keycloak_subject)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [email, "Context Test User", `context-${Date.now()}`]
    );

    const userId = userResult.rows[0].id;

    const organizationResult = await db.query(
      `
        INSERT INTO organizations (name, slug)
        VALUES ($1, $2)
        RETURNING id
      `,
      ["Context Test Organization", `context-${Date.now()}`]
    );

    const organizationId = organizationResult.rows[0].id;

    await db.query(
      `
        INSERT INTO organization_members (organization_id, user_id, role)
        VALUES ($1, $2, $3)
      `,
      [organizationId, userId, "admin"]
    );

    const contexts = await findOrganizationContext(userId);

    expect(contexts).toHaveLength(1);
    expect(contexts[0].organization_id).toBe(organizationId);
    expect(contexts[0].organization_name).toBe("Context Test Organization");
    expect(contexts[0].role).toBe("admin");

    await db.query(
      `DELETE FROM organization_members WHERE user_id = $1`,
      [userId]
    );
    await db.query(
      `DELETE FROM organizations WHERE id = $1`,
      [organizationId]
    );
    await db.query(
      `DELETE FROM users WHERE id = $1`,
      [userId]
    );
  });
});