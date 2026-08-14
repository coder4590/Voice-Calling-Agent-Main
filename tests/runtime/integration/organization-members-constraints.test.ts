import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";

describe("Organization membership constraints", () => {
  it("rejects a membership for a nonexistent organization", async () => {
    const userResult = await db.query(
      `
      INSERT INTO users (email, full_name)
      VALUES ($1, $2)
      RETURNING id
      `,
      [`orphan-org-${Date.now()}@example.com`, "Test User"]
    );

    const userId = userResult.rows[0].id;

    await expect(
      db.query(
        `
        INSERT INTO organization_members
          (organization_id, user_id, role)
        VALUES ($1, $2, $3)
        `,
        ["00000000-0000-0000-0000-000000000000", userId, "viewer"]
      )
    ).rejects.toThrow();

    await db.query(
      "DELETE FROM users WHERE id = $1",
      [userId]
    );
  });

  it("rejects a membership for a nonexistent user", async () => {
    const orgResult = await db.query(
      `
      INSERT INTO organizations (name, slug)
      VALUES ($1, $2)
      RETURNING id
      `,
      [
        "Constraint Test Organization",
        `constraint-org-${Date.now()}`
      ]
    );

    const organizationId = orgResult.rows[0].id;

    await expect(
      db.query(
        `
        INSERT INTO organization_members
          (organization_id, user_id, role)
        VALUES ($1, $2, $3)
        `,
        [
          organizationId,
          "00000000-0000-0000-0000-000000000000",
          "viewer"
        ]
      )
    ).rejects.toThrow();

    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [organizationId]
    );
  });
});