import { validateAgentConfiguration } from "../agent-types/validation";
import { findAgentType } from "../agent-types/service";
import { db } from "../../db/postgres/client";
import type { Agent, AgentStatus } from "./types";
import { assertValidAgentStatusTransition } from "./lifecycle";

type CreateAgentInput = {
  organizationId: string;
  agentTypeKey: string;
  agentTypeVersion: number;
  name: string;
  description?: string;
  configuration?: Record<string, unknown>;
};

type UpdateAgentInput = {
  name?: string;
  description?: string | null;
  configuration?: Record<string, unknown>;
  status?: AgentStatus;
};

function mapAgent(row: any): Agent {
  return {
    id: row.id,
    organizationId: row.organization_id,
    agentTypeKey: row.agent_type_key,
    agentTypeVersion: row.agent_type_version,
    name: row.name,
    description: row.description,
    status: row.status,
    configuration: row.configuration,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createAgent(
  input: CreateAgentInput
): Promise<Agent> {
  const agentType = findAgentType(
    input.agentTypeKey,
    input.agentTypeVersion
  );

  if (!agentType) {
    throw new Error(
      `Unknown agent type: ${input.agentTypeKey}:v${input.agentTypeVersion}`
    );
  }

  const normalizedConfiguration =
    validateAgentConfiguration(
      agentType,
      input.configuration ?? {}
    );

  const result = await db.query(
    `
      INSERT INTO agents (
        organization_id,
        agent_type_key,
        agent_type_version,
        name,
        description,
        configuration
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `,
    [
      input.organizationId,
      input.agentTypeKey,
      input.agentTypeVersion,
      input.name,
      input.description ?? null,
      JSON.stringify(normalizedConfiguration),
    ]
  );

  return mapAgent(result.rows[0]);
}

export async function findAgent(
  organizationId: string,
  agentId: string
): Promise<Agent | null> {
  const result = await db.query(
    `
      SELECT *
      FROM agents
      WHERE id = $1
        AND organization_id = $2
      LIMIT 1
    `,
    [agentId, organizationId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapAgent(result.rows[0]);
}

export async function listAgents(
  organizationId: string
): Promise<Agent[]> {
  const result = await db.query(
    `
      SELECT *
      FROM agents
      WHERE organization_id = $1
      ORDER BY created_at DESC
    `,
    [organizationId]
  );

  return result.rows.map(mapAgent);
}

export async function updateAgent(
  organizationId: string,
  agentId: string,
  input: UpdateAgentInput
): Promise<Agent | null> {
  const existingAgent = await findAgent(
    organizationId,
    agentId
  );

  if (!existingAgent) {
    return null;
  }

  const agentType = findAgentType(
    existingAgent.agentTypeKey,
    existingAgent.agentTypeVersion
  );

  if (!agentType) {
    throw new Error(
      `Unknown agent type: ${existingAgent.agentTypeKey}:v${existingAgent.agentTypeVersion}`
    );
  }

  let normalizedConfiguration:
    Record<string, unknown> | undefined;

  if (input.configuration !== undefined) {
    normalizedConfiguration =
      validateAgentConfiguration(
        agentType,
        input.configuration
      );
  }

  if (input.status !== undefined) {
    assertValidAgentStatusTransition(
      existingAgent.status,
      input.status
    );
  }

  const result = await db.query(
    `
      UPDATE agents
      SET
        name = COALESCE($3, name),
        description = COALESCE($4, description),
        configuration = COALESCE($5, configuration),
        status = COALESCE($6, status),
        updated_at = NOW()
      WHERE id = $1
        AND organization_id = $2
      RETURNING *
    `,
    [
      agentId,
      organizationId,
      input.name ?? null,
      input.description ?? null,
      normalizedConfiguration !== undefined
        ? JSON.stringify(normalizedConfiguration)
        : null,
      input.status ?? null,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapAgent(result.rows[0]);
}