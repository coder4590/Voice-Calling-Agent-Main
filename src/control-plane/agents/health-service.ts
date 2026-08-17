import {
  getAgentDeployment,
  updateAgentDeploymentHealth,
  type AgentDeployment,
  type DeploymentHealthStatus,
} from "./deployment-service";

export type DeploymentHealth = {
  deploymentId: string;
  organizationId: string;
  status: DeploymentHealthStatus;
  message: string | null;
  lastCheckedAt: Date | null;
};

export async function getDeploymentHealth(
  organizationId: string,
  deploymentId: string
): Promise<DeploymentHealth | null> {
  const deployment =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!deployment) {
    return null;
  }

  return {
    deploymentId: deployment.id,
    organizationId:
      deployment.organizationId,
    status: deployment.healthStatus,
    message: deployment.healthMessage,
    lastCheckedAt:
      deployment.lastHealthCheckAt,
  };
}

export async function reportDeploymentHealth(
  organizationId: string,
  deploymentId: string,
  input: {
    status: DeploymentHealthStatus;
    message?: string | null;
    checkedAt?: Date;
  }
): Promise<DeploymentHealth | null> {
  const deployment =
    await updateAgentDeploymentHealth(
      organizationId,
      deploymentId,
      input
    );

  if (!deployment) {
    return null;
  }

  return {
    deploymentId: deployment.id,
    organizationId:
      deployment.organizationId,
    status: deployment.healthStatus,
    message: deployment.healthMessage,
    lastCheckedAt:
      deployment.lastHealthCheckAt,
  };
}