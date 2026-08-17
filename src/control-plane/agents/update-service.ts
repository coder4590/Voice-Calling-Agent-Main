import {
  updateAgent,
} from "./service";
import {
  createAgentRevision,
  type AgentRevision,
} from "./revision-service";
import {
  createAuditEvent,
} from "../audit/service";
import type { Agent } from "./types";

export type SafeAgentUpdateResult = {
  agent: Agent;
  revision: AgentRevision;
};

export async function updateAgentAndCreateRevision(
  organizationId: string,
  agentId: string,
  input: Parameters<typeof updateAgent>[2],
  createdBy?: string | null
): Promise<SafeAgentUpdateResult> {
  const updatedAgent = await updateAgent(
    organizationId,
    agentId,
    input
  );

  if (!updatedAgent) {
    throw new Error(
      `Agent not found: ${agentId}`
    );
  }

  const revision = await createAgentRevision(
    updatedAgent,
    createdBy
  );

  await createAuditEvent({
    organizationId,
    actorUserId: createdBy ?? null,
    action: "agent.updated",
    agentId: updatedAgent.id,
    metadata: {
      changedConfiguration:
        input.configuration !== undefined,
      changedConfigurationFields:
        input.configuration !== undefined
          ? Object.keys(input.configuration)
          : [],
      changedName:
        input.name !== undefined,
      changedDescription:
        input.description !== undefined,
      changedStatus:
        input.status !== undefined,
    },
  });

  await createAuditEvent({
    organizationId,
    actorUserId: createdBy ?? null,
    action: "revision.created",
    agentId: updatedAgent.id,
    revisionId: revision.id,
    metadata: {
      revisionNumber:
        revision.revisionNumber,
    },
  });

  return {
    agent: updatedAgent,
    revision,
  };
}