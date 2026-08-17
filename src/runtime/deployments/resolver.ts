import {
  getAgentDeployment,
} from "../../control-plane/agents/deployment-service";
import { validateAgentDeployment } from "../../control-plane/agents/deployment-validation";
import {
  buildRuntimeContract,
} from "../contracts/builder";
import type { RuntimeContract } from "../contracts/types";

export async function resolveRuntimeDeployment(
  organizationId: string,
  deploymentId: string
): Promise<RuntimeContract> {
  const deployment = await getAgentDeployment(
    organizationId,
    deploymentId
  );

  if (!deployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  if (deployment.organizationId !== organizationId) {
    throw new Error(
      `Deployment organization mismatch: ${deploymentId}`
    );
  }

  if (deployment.status !== "active") {
    throw new Error(
      `Deployment is not active: ${deployment.id}`
    );
  }

  const validation =
    await validateAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!validation.ready) {
    throw new Error(
      `Deployment is not runtime-ready: ${validation.issues
        .map((issue) => issue.code)
        .join(", ")}`
    );
  }

  return buildRuntimeContract({
    deploymentId: deployment.id,
    organizationId: deployment.organizationId,
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,

    agentTypeKey: deployment.agentTypeKey,
    agentTypeVersion: deployment.agentTypeVersion,

    provider: deployment.provider,
    runtimeProfile: deployment.runtimeProfile,
    environment: deployment.environment,

    configuration: {
      ...deployment.configuration,
    },

    capabilities: [
      ...deployment.capabilities,
    ],
  });
}