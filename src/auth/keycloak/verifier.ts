import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

const KEYCLOAK_ISSUER =
  process.env.KEYCLOAK_ISSUER ||
  'http://localhost:8080/realms/devetroon-voice';

const KEYCLOAK_AUDIENCE =
  process.env.KEYCLOAK_AUDIENCE ||
  'account';

const JWKS = createRemoteJWKSet(
  new URL(`${KEYCLOAK_ISSUER}/protocol/openid-connect/certs`)
);

export type KeycloakClaims = JWTPayload & {
  sub: string;
  email?: string;
  name?: string;
  preferred_username?: string;
};

export async function verifyKeycloakToken(
  token: string
): Promise<KeycloakClaims> {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: KEYCLOAK_ISSUER,
    audience: KEYCLOAK_AUDIENCE,
    algorithms: ['RS256'],
  });

  if (!payload.sub) {
    throw new Error('Keycloak token is missing subject');
  }

  return payload as KeycloakClaims;
}