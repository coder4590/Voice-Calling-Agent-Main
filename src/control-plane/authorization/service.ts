import { db } from "../../db/postgres/client";

export type OrganizationRole =
  | "owner"
  | "admin"
  | "manager"
  | "agent_manager"
  | "viewer";

export async function findOrganizationMembership(
  userId: string,
  organizationId: string
): Promise<{ role: OrganizationRole } | null> {
  const result = await db.query<{ role: OrganizationRole }>(
    `
      SELECT role
      FROM organization_members
      WHERE user_id = $1
        AND organization_id = $2
      LIMIT 1
    `,
    [userId, organizationId]
  );

  return result.rows[0] ?? null;
}

export function roleCanPerform(
  role: OrganizationRole,
  allowedRoles: OrganizationRole[]
): boolean {
  return allowedRoles.includes(role);
}