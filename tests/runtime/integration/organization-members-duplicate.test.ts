import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";

describe("Organization membership uniqueness", () => {
  it("rejects duplicate membership for the same user and organization", async () => {
    const orgResult = await db.query(
      `
      INSERT INTO organizations (name, slug)
      VALUES ($1, $2)
      RETURNING id
      `,
      [
        "Duplicate Membership Organization",
        `duplicate-membership-${Date.now()}`
      ]
    );

    const userResult = await db.query(
      `
      INSERT INTO users (email, full_name)
      VALUES ($1, $2)
      RETURNING id
      `,
      [
        `duplicate-member-${Date.now()}@example.com`,
        "Duplicate Membership User"
      ]
    );

    const organizationId = orgResult.rows[0].id;
    const userId = userResult.rows[0].id;

    await db.query(
      `
      INSERT INTO organization_members
        (organization_id, user_id, role)
      VALUES ($1, $2, $3)
      `,
      [organizationId, userId, "viewer"]
    );

    await expect(
      db.query(
        `
        INSERT INTO organization_members
          (organization_id, user_id, role)
        VALUES ($1, $2, $3)
        `,
        [organizationId, userId, "admin"]
      )
    ).rejects.toThrow();

    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [organizationId]
    );

    await db.query(
      "DELETE FROM users WHERE id = $1",
      [userId]
    );
  });
});