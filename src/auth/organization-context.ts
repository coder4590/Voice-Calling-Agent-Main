import { db } from "../db/postgres/client";

export type OrganizationContext = {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  role: "owner" | "admin" | "manager" | "agent_manager" | "viewer";
};

export async function findOrganizationContext(
  userId: string
): Promise<OrganizationContext[]> {
  const result = await db.query<OrganizationContext>(
    `
      SELECT
        o.id AS organization_id,
        o.name AS organization_name,
        o.slug AS organization_slug,
        om.role
      FROM organization_members om
      JOIN organizations o
        ON o.id = om.organization_id
      WHERE om.user_id = $1
        AND o.status = 'active'
      ORDER BY o.created_at ASC
    `,
    [userId]
  );

  return result.rows;
}