import {
  getControlPlaneSession,
} from "../auth/control-plane-session";

export type RuntimeDeploymentSummary = {
  id: string;
  organizationId: string;
  agentId: string;
  revisionId: string;

  environment:
    | "development"
    | "staging"
    | "production";

  provider: string;
  runtimeProfile: string;

  status:
    | "pending"
    | "validating"
    | "deploying"
    | "active"
    | "failed"
    | "stopping"
    | "stopped"
    | "rolled_back";
};

export async function listAgentDeployments(
  organizationId: string,
  agentId: string
): Promise<RuntimeDeploymentSummary[]> {
  const session =
    getControlPlaneSession();

  if (!session) {
    throw new Error(
      "Control Plane session is required"
    );
  }

  if (
    session.organizationId !==
    organizationId
  ) {
    throw new Error(
      "Control Plane organization mismatch"
    );
  }

  const response = await fetch(
    `/api/deployments/agents/${encodeURIComponent(
      agentId
    )}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "X-Organization-Id":
          session.organizationId,
      },
    }
  );

  if (!response.ok) {
    const body =
      await response.json().catch(
        () => null
      );

    throw new Error(
      body?.message ||
        `Failed to load deployments: ${response.status}`
    );
  }

  const data =
    await response.json();

  return data.deployments ?? [];
}

export async function getActiveAgentDeployment(
  organizationId: string,
  agentId: string
): Promise<RuntimeDeploymentSummary | null> {
  const deployments =
    await listAgentDeployments(
      organizationId,
      agentId
    );

  const activeDeployments =
    deployments.filter(
      (deployment) =>
        deployment.status === "active"
    );

  if (
    activeDeployments.length === 0
  ) {
    return null;
  }

  const productionDeployment =
    activeDeployments.find(
      (deployment) =>
        deployment.environment ===
        "production"
    );

  return (
    productionDeployment ??
    activeDeployments[0]
  );
}