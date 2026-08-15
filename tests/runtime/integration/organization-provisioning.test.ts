import { describe, expect, it } from "vitest";
import { createOrganization, addOrganizationOwner } from "../../../src/control-plane/organizations/service";
import { db } from "../../../src/db/postgres/client";

describe("Organization provisioning", () => {
  it("creates an organization and assigns the user as owner", async () => {
    const userResult = await db.query<{ id: string }>(
      `
        SELECT id
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      ["test-user@devetroon.local"]
    );

    expect(userResult.rows).toHaveLength(1);

    const userId = userResult.rows[0].id;

    const organization = await createOrganization({
    name: "Devetroon Test",
    slug: `devetroon-test-${Date.now()}`,
    industry: "voice-ai",
    });
    await addOrganizationOwner(organization.id, userId);

    expect(organization.name).toBe("Devetroon Test");
    expect(organization.slug).toMatch(/^devetroon-test-\d+$/);

    const membershipResult = await db.query<{
      role: string;
    }>(
      `
        SELECT role
        FROM organization_members
        WHERE organization_id = $1
          AND user_id = $2
      `,
      [organization.id, userId]
    );

    expect(membershipResult.rows).toHaveLength(1);
    expect(membershipResult.rows[0].role).toBe("owner");
  });
});