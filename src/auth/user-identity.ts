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

export async function provisionUserFromKeycloak(input: {
  keycloakSubject: string;
  email: string;
  fullName: string;
}): Promise<AuthenticatedUser> {
  const result = await db.query<AuthenticatedUser>(
    `
      INSERT INTO users (
        email,
        full_name,
        keycloak_subject
      )
      VALUES ($1, $2, $3)
      ON CONFLICT (keycloak_subject)
      DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        updated_at = NOW()
      RETURNING
        id,
        email,
        full_name,
        status,
        keycloak_subject
    `,
    [
      input.email,
      input.fullName,
      input.keycloakSubject,
    ]
  );

  return result.rows[0];
}