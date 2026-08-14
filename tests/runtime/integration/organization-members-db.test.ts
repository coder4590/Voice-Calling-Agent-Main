import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";

describe("Organization membership database", () => {
  it("can connect a user to an organization with a role", async () => {
    const orgSlug = `membership-org-${Date.now()}`;
    const email = `member-${Date.now()}@example.com`;

    const orgResult = await db.query(
      `
      INSERT INTO organizations (name, slug)
      VALUES ($1, $2)
      RETURNING id
      `,
      ["Membership Test Organization", orgSlug]
    );

    const userResult = await db.query(
      `
      INSERT INTO users (email, full_name)
      VALUES ($1, $2)
      RETURNING id
      `,
      [email, "Membership Test User"]
    );

    const organizationId = orgResult.rows[0].id;
    const userId = userResult.rows[0].id;

    await db.query(
      `
      INSERT INTO organization_members
        (organization_id, user_id, role)
      VALUES ($1, $2, $3)
      `,
      [organizationId, userId, "owner"]
    );

    const membershipResult = await db.query(
      `
      SELECT organization_id, user_id, role
      FROM organization_members
      WHERE organization_id = $1
        AND user_id = $2
      `,
      [organizationId, userId]
    );

    expect(membershipResult.rows).toHaveLength(1);
    expect(membershipResult.rows[0].organization_id).toBe(organizationId);
    expect(membershipResult.rows[0].user_id).toBe(userId);
    expect(membershipResult.rows[0].role).toBe("owner");

    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [organizationId]
    );

    const remainingMembership = await db.query(
      `
      SELECT *
      FROM organization_members
      WHERE organization_id = $1
      `,
      [organizationId]
    );

    expect(remainingMembership.rows).toHaveLength(0);

    await db.query(
      "DELETE FROM users WHERE id = $1",
      [userId]
    );
  });
});