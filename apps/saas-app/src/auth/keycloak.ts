import Keycloak from "keycloak-js";

export type App2Session = {
  accessToken: string;
  organizationId: string;
};

const keycloak = new Keycloak({
  url:
    import.meta.env.VITE_KEYCLOAK_URL ||
    "http://localhost:8080",
  realm:
    import.meta.env.VITE_KEYCLOAK_REALM ||
    "devetroon-voice",
  clientId:
    import.meta.env.VITE_KEYCLOAK_CLIENT_ID ||
    "devetroon-voice-web",
});

let initialized = false;

function organizationIdFromToken(): string | null {
  const claims =
    keycloak.tokenParsed as
      | Record<string, unknown>
      | undefined;

  if (!claims) return null;

  const direct = claims.organization_id;
  if (typeof direct === "string" && direct.trim()) {
    return direct;
  }

  const camel = claims.organizationId;
  if (typeof camel === "string" && camel.trim()) {
    return camel;
  }

  return null;
}

export async function initializeApp2Auth(): Promise<void> {
  if (initialized) return;

  const authenticated = await keycloak.init({
    onLoad: "check-sso",
    pkceMethod: "S256",
    checkLoginIframe: false,
  });

  initialized = true;

  if (!authenticated) {
    await keycloak.login({
      redirectUri: window.location.href,
    });
    return;
  }

  await refreshApp2Token();
}

export async function refreshApp2Token(): Promise<string> {
  if (!keycloak.authenticated) {
    throw new Error(
      "App #2 Keycloak session is not authenticated.",
    );
  }

  await keycloak.updateToken(30);

  if (!keycloak.token) {
    throw new Error(
      "Keycloak did not provide an access token.",
    );
  }

  const organizationId = organizationIdFromToken();

  if (!organizationId) {
    throw new Error(
      "Keycloak token does not contain an organization ID.",
    );
  }

  const session: App2Session = {
    accessToken: keycloak.token,
    organizationId,
  };

  localStorage.setItem(
    "control_plane_session",
    JSON.stringify(session),
  );
  localStorage.setItem(
    "devetroon.organizationId",
    organizationId,
  );

  return keycloak.token;
}

export function getApp2OrganizationId(): string {
  return (
    localStorage.getItem("devetroon.organizationId") ||
    localStorage.getItem("organizationId") ||
    ""
  );
}
