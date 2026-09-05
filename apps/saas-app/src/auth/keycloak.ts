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
let initializationPromise: Promise<void> | null = null;

async function resolveOrganizationIdFromBackend(
  accessToken: string,
): Promise<string> {
  const response = await fetch("/api/me", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    credentials: "include",
  });

  if (!response.ok) {
    let message = `Failed to load organization context (${response.status}).`;

    try {
      const body = (await response.json()) as {
        message?: string;
      };

      if (body.message) {
        message = body.message;
      }
    } catch {
      // Keep the HTTP-status message.
    }

    throw new Error(message);
  }

  const body = (await response.json()) as {
    organizations?: Array<{
      organization_id: string;
      organization_name: string;
      organization_slug: string;
      role: string;
    }>;
  };

  const organization = body.organizations?.[0];

  if (!organization?.organization_id) {
    throw new Error(
      "The authenticated user does not belong to any organization.",
    );
  }

  return organization.organization_id;
}

export async function initializeApp2Auth(): Promise<void> {
  if (initialized) {
    return;
  }

  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    const authenticated = await keycloak.init({
      onLoad: "check-sso",
      pkceMethod: "S256",
      checkLoginIframe: false,
    });

    if (!authenticated) {
      await keycloak.login({
        redirectUri: window.location.href,
      });
      return;
    }

    await refreshApp2Token();
    initialized = true;
  })();

  try {
    await initializationPromise;
  } finally {
    initializationPromise = null;
  }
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

  let organizationId =
    getApp2OrganizationId();

  if (!organizationId) {
    organizationId =
      await resolveOrganizationIdFromBackend(
        keycloak.token,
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

export function getApp2AccessToken(): string {
  try {
    const session =
      localStorage.getItem(
        "control_plane_session",
      );

    if (session) {
      const parsed = JSON.parse(session) as {
        accessToken?: string;
      };

      if (
        typeof parsed.accessToken === "string" &&
        parsed.accessToken
      ) {
        return parsed.accessToken;
      }
    }
  } catch {
    // Fall through to the Keycloak session.
  }

  return "";
}

export function getApp2OrganizationId(): string {
  return (
    localStorage.getItem("devetroon.organizationId") ||
    localStorage.getItem("organizationId") ||
    ""
  );
}
