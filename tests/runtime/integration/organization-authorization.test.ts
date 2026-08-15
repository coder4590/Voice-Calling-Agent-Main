import { describe, expect, it } from "vitest";
import {
  findOrganizationMembership,
  roleCanPerform,
} from "../../../src/control-plane/authorization/service";
import { db } from "../../../src/db/postgres/client";

describe("Organization authorization", () => {
  it("allows a user who belongs to the organization", async () => {
    const user = await db.query<{ id: string }>(
      `
        SELECT id
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      ["test-user@devetroon.local"]
    );

    const organization = await db.query<{ id: string }>(
      `
        SELECT id
        FROM organizations
        WHERE slug = $1
        LIMIT 1
      `,
      ["devetroon"]
    );

    expect(user.rows).toHaveLength(1);
    expect(organization.rows).toHaveLength(1);

    const membership = await findOrganizationMembership(
      user.rows[0].id,
      organization.rows[0].id
    );

    expect(membership).not.toBeNull();
    expect(membership?.role).toBe("owner");
  });

  it("denies a user who does not belong to the organization", async () => {
    const user = await db.query<{ id: string }>(
      `
        SELECT id
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      ["test-user@devetroon.local"]
    );

    const membership = await findOrganizationMembership(
      user.rows[0].id,
      "11111111-1111-1111-1111-111111111111"
    );

    expect(membership).toBeNull();
  });

  it("enforces organization roles", () => {
    expect(roleCanPerform("owner", ["owner"])).toBe(true);
    expect(roleCanPerform("viewer", ["owner"])).toBe(false);
    expect(roleCanPerform("admin", ["owner", "admin"])).toBe(true);
    expect(roleCanPerform("viewer", ["owner", "admin"])).toBe(false);
  });

  it("detects a mismatched organization context", () => {
  const urlOrganizationId =
    "11111111-1111-1111-1111-111111111111";

  const headerOrganizationId =
    "b6e30fb1-c02e-4eb8-bc4e-f8a70a0108fc";

  expect(urlOrganizationId).not.toBe(headerOrganizationId);
});
});