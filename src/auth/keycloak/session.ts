import keycloak from "./client";
import {
  setControlPlaneSession,
  clearControlPlaneSession,
  type ControlPlaneSession,
} from "../control-plane-session";

export type KeycloakSession = {
  authenticated: boolean;
  session: ControlPlaneSession | null;
};

let initialized = false;

export async function initializeKeycloak(): Promise<KeycloakSession> {
  if (initialized) {
    return {
      authenticated: !!keycloak.authenticated,
      session: buildSession(),
    };
  }

  const authenticated = await keycloak.init({
    onLoad: "check-sso",
    pkceMethod: "S256",
    checkLoginIframe: false,
  });

  initialized = true;

  if (!authenticated) {
    clearControlPlaneSession();

    return {
      authenticated: false,
      session: null,
    };
  }

  await refreshKeycloakSession();

  return {
    authenticated: true,
    session: buildSession(),
  };
}

export async function loginWithKeycloak(): Promise<void> {
  await keycloak.login();
}

export async function logoutFromKeycloak(): Promise<void> {
  clearControlPlaneSession();

  await keycloak.logout({
    redirectUri: window.location.origin,
  });
}

export async function refreshKeycloakSession(): Promise<string> {
  if (!keycloak.authenticated) {
    throw new Error(
      "Keycloak session is not authenticated"
    );
  }

  await keycloak.updateToken(30);

  if (!keycloak.token) {
    throw new Error(
      "Keycloak did not provide an access token"
    );
  }

  const session: ControlPlaneSession = {
    accessToken: keycloak.token,
    organizationId:
      getOrganizationIdFromToken(),
  };

  if (!session.organizationId) {
    throw new Error(
      "Keycloak session does not contain an organization ID"
    );
  }

  setControlPlaneSession(session);

  return keycloak.token;
}

export function getKeycloakToken():
  | string
  | null {
  return keycloak.token ?? null;
}

export function getKeycloakProfile(): {
  subject: string | undefined;
  email: string | undefined;
  name: string | undefined;
} {
  return {
    subject: keycloak.subject,
    email: keycloak.tokenParsed?.email,
    name:
      keycloak.tokenParsed?.name ||
      keycloak.tokenParsed
        ?.preferred_username,
  };
}

function buildSession():
  | ControlPlaneSession
  | null {
  if (
    !keycloak.authenticated ||
    !keycloak.token
  ) {
    return null;
  }

  const organizationId =
    getOrganizationIdFromToken();

  if (!organizationId) {
    return null;
  }

  return {
    accessToken: keycloak.token,
    organizationId,
  };
}

function getOrganizationIdFromToken():
  | string
  | null {
  const claims =
    keycloak.tokenParsed as
      | Record<string, unknown>
      | undefined;

  if (!claims) {
    return null;
  }

  const directOrganizationId =
    claims.organization_id;

  if (
    typeof directOrganizationId ===
    "string"
  ) {
    return directOrganizationId;
  }

  const organizationId =
    claims.organizationId;

  if (
    typeof organizationId === "string"
  ) {
    return organizationId;
  }

  return null;
}