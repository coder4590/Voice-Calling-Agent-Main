import {
  getAgentDeployment,
  updateAgentDeploymentStatus,
  type AgentDeployment,
} from "./deployment-service";
import { validateAgentDeployment } from "./deployment-validation";
import { createAuditEvent } from "../audit/service";
import {
  createOperationalEvent,
} from "../operations/service";

export async function deployAgent(
  organizationId: string,
  deploymentId: string,
  actorUserId?: string | null
): Promise<AgentDeployment> {
  const deployment = await getAgentDeployment(
    organizationId,
    deploymentId
  );

  if (!deployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  if (
    deployment.status !== "pending" &&
    deployment.status !== "failed"
  ) {
    throw new Error(
      `Deployment cannot be started from status: ${deployment.status}`
    );
  }

  const validating =
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "validating"
    );

  if (!validating) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  await createAuditEvent({
    organizationId,
    actorUserId: actorUserId ?? null,
    action: "deployment.status.changed",
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,
    deploymentId: deployment.id,
    metadata: {
      from: deployment.status,
      to: "validating",
    },
  });

  const validation =
    await validateAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!validation.ready) {
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "failed"
    );

    await createAuditEvent({
      organizationId,
      actorUserId: actorUserId ?? null,
      action: "deployment.deploy.failed",
      agentId: deployment.agentId,
      revisionId: deployment.revisionId,
      deploymentId: deployment.id,
      metadata: {
        issues: validation.issues.map(
          (issue) => issue.code
        ),
      },
    });

    throw new Error(
      `Deployment validation failed: ${validation.issues
        .map((issue) => issue.code)
        .join(", ")}`
    );
  }

  const deploying =
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "deploying"
    );

  if (!deploying) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  await createAuditEvent({
    organizationId,
    actorUserId: actorUserId ?? null,
    action: "deployment.status.changed",
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,
    deploymentId: deployment.id,
    metadata: {
      from: "validating",
      to: "deploying",
    },
  });

  const active =
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "active"
    );

  if (!active) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  await createAuditEvent({
    organizationId,
    actorUserId: actorUserId ?? null,
    action: "deployment.status.changed",
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,
    deploymentId: deployment.id,
    metadata: {
      from: "deploying",
      to: "active",
    },
  });

  return active;
}

export async function undeployAgent(
  organizationId: string,
  deploymentId: string,
  actorUserId?: string | null
): Promise<AgentDeployment> {
  const deployment = await getAgentDeployment(
    organizationId,
    deploymentId
  );

  if (!deployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  if (deployment.status !== "active") {
    throw new Error(
      `Deployment cannot be undeployed from status: ${deployment.status}`
    );
  }

  const stopping =
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "stopping"
    );

  if (!stopping) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  await createAuditEvent({
    organizationId,
    actorUserId: actorUserId ?? null,
    action: "deployment.status.changed",
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,
    deploymentId: deployment.id,
    metadata: {
      from: "active",
      to: "stopping",
    },
  });

  const stopped =
    await updateAgentDeploymentStatus(
      organizationId,
      deploymentId,
      "stopped"
    );

  if (!stopped) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  await createAuditEvent({
    organizationId,
    actorUserId: actorUserId ?? null,
    action: "deployment.status.changed",
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,
    deploymentId: deployment.id,
    metadata: {
      from: "stopping",
      to: "stopped",
    },
  });

  return stopped;
}