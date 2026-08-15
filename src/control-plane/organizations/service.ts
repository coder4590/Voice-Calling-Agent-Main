import { db } from "../../db/postgres/client";

export type Organization = {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  status: "active" | "suspended" | "deleted";
};

export async function createOrganization(input: {
  name: string;
  slug: string;
  industry?: string;
}): Promise<Organization> {
  const result = await db.query<Organization>(
    `
      INSERT INTO organizations (
        name,
        slug,
        industry
      )
      VALUES ($1, $2, $3)
      RETURNING
        id,
        name,
        slug,
        industry,
        status
    `,
    [
      input.name,
      input.slug,
      input.industry ?? null,
    ]
  );

  return result.rows[0];
}
export async function findOrganizationById(
  organizationId: string
): Promise<Organization | null> {
  const result = await db.query<Organization>(
    `
      SELECT
        id,
        name,
        slug,
        industry,
        status
      FROM organizations
      WHERE id = $1
      LIMIT 1
    `,
    [organizationId]
  );

  return result.rows[0] ?? null;
}

export async function addOrganizationOwner(
  organizationId: string,
  userId: string
): Promise<void> {
  await db.query(
    `
      INSERT INTO organization_members (
        organization_id,
        user_id,
        role
      )
      VALUES ($1, $2, 'owner')
      ON CONFLICT (organization_id, user_id)
      DO UPDATE SET role = 'owner'
    `,
    [organizationId, userId]
  );
}