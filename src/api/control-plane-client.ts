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

export type ControlPlaneUser = {
  id: string;
  email: string;
  name: string;
};

export type ControlPlaneMeResponse = {
  user: ControlPlaneUser;
  organizations: ControlPlaneOrganization[];
};

export function getControlPlaneToken(): string | null {
  const token =
    localStorage.getItem("keycloak_access_token");

  return token?.trim() || null;
}

export function setControlPlaneToken(
  token: string
): void {
  localStorage.setItem(
    "keycloak_access_token",
    token
  );
}

export function clearControlPlaneToken(): void {
  localStorage.removeItem(
    "keycloak_access_token"
  );
}

export async function getControlPlaneMe(
  token?: string,
  organizationId?: string
): Promise<ControlPlaneMeResponse> {
  const accessToken =
    token?.trim() ||
    getControlPlaneToken();

  if (!accessToken) {
    throw new Error(
      "Keycloak access token is required"
    );
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  };

  if (organizationId) {
    headers["X-Organization-Id"] =
      organizationId;
  }

  const response = await fetch(
    "/api/me",
    {
      method: "GET",
      headers,
    }
  );

  if (!response.ok) {
    const body =
      await response.json().catch(
        () => null
      );

    throw new Error(
      body?.message ||
        `Control Plane authentication failed: ${response.status}`
    );
  }

  return response.json();
}