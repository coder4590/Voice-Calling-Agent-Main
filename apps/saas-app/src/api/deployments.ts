
import { apiFetch } from "./client";

export type Deployment = Record<string, unknown>;
export type DeploymentStaleness = Record<string, unknown>;

export async function listAgentDeployments(
  agentId: string,
): Promise<Deployment[]> {
  const result = await apiFetch<{ deployments: Deployment[] }>(
    `/api/deployments/agent/${encodeURIComponent(agentId)}`,
  );

  return result.deployments;
}

export async function createDeployment(
  input: {
    agentId: string;
    revisionId: string;
    environment: string;
    provider: string;
    metadata?: Record<string, unknown>;
  },
): Promise<Deployment> {
  const result = await apiFetch<{ deployment: Deployment }>(
    "/api/deployments",
    {
      method: "POST",
      headers: {
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify(input),
    },
  );

  return result.deployment;
}

export async function getDeploymentStaleness(
  deploymentId: string,
): Promise<DeploymentStaleness> {
  const result =
    await apiFetch<{ staleness: DeploymentStaleness }>(
      `/api/deployments/${encodeURIComponent(deploymentId)}/staleness`,
    );

  return result.staleness;
}

export async function deployDeployment(
  deploymentId: string,
): Promise<Deployment> {
  const result =
    await apiFetch<{ deployment: Deployment }>(
      `/api/deployments/${encodeURIComponent(deploymentId)}/deploy`,
      { method: "POST" },
    );

  return result.deployment;
}

export async function undeployDeployment(
  deploymentId: string,
): Promise<Deployment> {
  const result =
    await apiFetch<{ deployment: Deployment }>(
      `/api/deployments/${encodeURIComponent(deploymentId)}/undeploy`,
      { method: "POST" },
    );

  return result.deployment;
}

export async function rollbackDeployment(
  deploymentId: string,
  targetRevisionId: string,
): Promise<Deployment> {
  const result =
    await apiFetch<{ deployment: Deployment }>(
      `/api/deployments/${encodeURIComponent(deploymentId)}/rollback`,
      {
        method: "POST",
        body: JSON.stringify({ targetRevisionId }),
      },
    );

  return result.deployment;
}
