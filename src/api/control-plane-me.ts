import {
  getKeycloakToken,
  refreshKeycloakSession,
} from "../auth/keycloak/session";
import {
  setControlPlaneSession,
} from "../auth/control-plane-session";

export type ControlPlaneOrganization = {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  role:
    | "owner"
    | "admin"
    | "manager"
    | "agent_manager"
    | "viewer";
};

export type ControlPlaneMe = {
  user: {
    id: string;
    email: string;
    name: string;
  };
  organizations: ControlPlaneOrganization[];
};

export async function fetchControlPlaneMe(): Promise<ControlPlaneMe> {
  let token = getKeycloakToken();

  if (!token) {
    token = await refreshKeycloakSession();
  }

  const response = await fetch("/api/me", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const body = await response.json().catch(
      () => null
    );

    throw new Error(
      body?.message ||
        `Failed to load Control Plane user: ${response.status}`
    );
  }

  const data =
    (await response.json()) as ControlPlaneMe;

  if (!data.organizations?.length) {
    throw new Error(
      "Authenticated user does not belong to an active organization"
    );
  }

  const selectedOrganization =
    data.organizations[0];

  setControlPlaneSession({
    accessToken: token,
    organizationId:
      selectedOrganization.organization_id,
  });

  return data;
}