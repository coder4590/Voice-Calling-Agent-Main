import {
  createAgentDeployment,
  getAgentDeployment,
  type AgentDeployment,
} from "./deployment-service";
import {
  getAgentRevisionById,
} from "./revision-service";
import {
  deployAgent,
} from "./deployment-orchestrator";
import {
  createAuditEvent,
} from "../audit/service";

export async function rollbackAgentDeployment(
  organizationId: string,
  deploymentId: string,
  targetRevisionId: string,
  createdBy?: string | null
): Promise<AgentDeployment> {
  const currentDeployment =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!currentDeployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  if (
    currentDeployment.status !== "active" &&
    currentDeployment.status !== "stopped"
  ) {
    throw new Error(
      `Deployment cannot be rolled back from status: ${currentDeployment.status}`
    );
  }

  const targetRevision =
    await getAgentRevisionById(
      organizationId,
      currentDeployment.agentId,
      targetRevisionId
    );

  if (!targetRevision) {
    throw new Error(
      `Rollback revision not found: ${targetRevisionId}`
    );
  }

  if (
    targetRevision.organizationId !==
    organizationId
  ) {
    throw new Error(
      `Rollback revision organization mismatch: ${targetRevisionId}`
    );
  }

  if (
    targetRevision.agentId !==
    currentDeployment.agentId
  ) {
    throw new Error(
      `Rollback revision agent mismatch: ${targetRevisionId}`
    );
  }

  if (
    targetRevision.id ===
    currentDeployment.revisionId
  ) {
    throw new Error(
      `Rollback target is already the current deployment revision: ${targetRevision.id}`
    );
  }

  const rollbackDeployment =
    await createAgentDeployment(
      targetRevision,
      {
        environment:
          currentDeployment.environment,
        provider:
          currentDeployment.provider,
        createdBy,
        metadata: {
          rollbackFromDeploymentId:
            currentDeployment.id,
          rollbackFromRevisionId:
            currentDeployment.revisionId,
          rollbackTargetRevisionId:
            targetRevision.id,
        },
      }
    );

  await createAuditEvent({
    organizationId,
    actorUserId: createdBy ?? null,
    action: "deployment.rollback.created",
    agentId: currentDeployment.agentId,
    revisionId: targetRevision.id,
    deploymentId: rollbackDeployment.id,
    metadata: {
      rollbackFromDeploymentId:
        currentDeployment.id,
      rollbackFromRevisionId:
        currentDeployment.revisionId,
    },
  });

  return deployAgent(
    organizationId,
    rollbackDeployment.id,
    createdBy
  );
}