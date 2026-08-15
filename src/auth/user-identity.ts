import { db } from "../db/postgres/client";

export type AuthenticatedUser = {
  id: string;
  email: string;
  full_name: string;
  status: "active" | "suspended";
  keycloak_subject: string;
};

export async function findUserByKeycloakSubject(
  keycloakSubject: string
): Promise<AuthenticatedUser | null> {
  const result = await db.query<AuthenticatedUser>(
    `
      SELECT
        id,
        email,
        full_name,
        status,
        keycloak_subject
      FROM users
      WHERE keycloak_subject = $1
      LIMIT 1
    `,
    [keycloakSubject]
  );

  return result.rows[0] ?? null;
}