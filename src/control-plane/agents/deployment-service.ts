import { db } from "../../db/postgres/client";
import type { AgentRevision } from "./revision-service";
import type { AgentCapability } from "../agent-types/types";
import {
  assertValidDeploymentStatusTransition,
} from "./deployment-lifecycle";

export type DeploymentEnvironment =
  | "development"
  | "staging"
  | "production";

export type DeploymentStatus =
  | "pending"
  | "validating"
  | "deploying"
  | "active"
  | "failed"
  | "stopping"
  | "stopped"
  | "rolled_back";

export type DeploymentHealthStatus =
  | "unknown"
  | "healthy"
  | "degraded"
  | "unhealthy";

export type AgentDeployment = {
  id: string;
  organizationId: string;
  agentId: string;
  revisionId: string;

  agentName: string;

  environment: DeploymentEnvironment;
  provider: string;
  runtimeProfile: string;

  agentTypeKey: string;
  agentTypeVersion: number;

  configuration: Record<string, unknown>;
  capabilities: AgentCapability[];

  status: DeploymentStatus;

  healthStatus: DeploymentHealthStatus;
  healthMessage: string | null;
  lastHealthCheckAt: Date | null;

  idempotencyKey: string | null;

  createdBy: string | null;
  createdAt: Date;
  startedAt: Date | null;
  stoppedAt: Date | null;

  metadata: Record<string, unknown>;
};

function mapDeployment(row: any): AgentDeployment {
  return {
    id: row.id,
    organizationId: row.organization_id,
    agentId: row.agent_id,
    revisionId: row.revision_id,

    agentName: row.agent_name,

    environment: row.environment,
    provider: row.provider,
    runtimeProfile: row.runtime_profile,

    agentTypeKey: row.agent_type_key,
    agentTypeVersion: row.agent_type_version,

    configuration: row.configuration,
    capabilities: row.capabilities,

    status: row.status,

    healthStatus: row.health_status,
    healthMessage: row.health_message,
    lastHealthCheckAt: row.last_health_check_at,

    idempotencyKey:
      row.idempotency_key ?? null,

    createdBy: row.created_by,
    createdAt: row.created_at,
    startedAt: row.started_at,
    stoppedAt: row.stopped_at,

    metadata: row.metadata,
  };
}

export async function createAgentDeployment(
  revision: AgentRevision,
  input: {
    environment: DeploymentEnvironment;
    provider: string;
    idempotencyKey?: string | null;
    createdBy?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<AgentDeployment> {
  const provider = input.provider.trim();

  if (!provider) {
    throw new Error(
      "Deployment provider is required"
    );
  }

  const idempotencyKey =
    input.idempotencyKey?.trim() || null;

  if (idempotencyKey) {
    const existing =
      await getAgentDeploymentByIdempotencyKey(
        revision.organizationId,
        idempotencyKey
      );

    if (existing) {
      const sameRequest =
        existing.agentId === revision.agentId &&
        existing.revisionId === revision.id &&
        existing.environment ===
          input.environment &&
        existing.provider === provider;

      if (!sameRequest) {
        throw new Error(
          `Idempotency key already belongs to a different deployment request: ${idempotencyKey}`
        );
      }

      return existing;
    }
  }

  try {
    const result = await db.query(
      `
        INSERT INTO agent_deployments (
          organization_id,
          agent_id,
          revision_id,
          agent_name,
          environment,
          provider,
          runtime_profile,
          agent_type_key,
          agent_type_version,
          configuration,
          capabilities,
          status,
          idempotency_key,
          created_by,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8,
          $9,
          $10,
          $11,
          'pending',
          $12,
          $13,
          $14
        )
        RETURNING *
      `,
      [
        revision.organizationId,
        revision.agentId,
        revision.id,
        revision.agentName,
        input.environment,
        provider,
        revision.runtimeProfile,
        revision.agentTypeKey,
        revision.agentTypeVersion,
        JSON.stringify(
          revision.configuration
        ),
        JSON.stringify(
          revision.capabilities
        ),
        idempotencyKey,
        input.createdBy ?? null,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

    return mapDeployment(
      result.rows[0]
    );
  } catch (error) {
    if (
      idempotencyKey &&
      error instanceof Error &&
      error.message.includes(
        "idx_agent_deployments_organization_idempotency"
      )
    ) {
      const existing =
        await getAgentDeploymentByIdempotencyKey(
          revision.organizationId,
          idempotencyKey
        );

      if (existing) {
        const sameRequest =
          existing.agentId === revision.agentId &&
          existing.revisionId === revision.id &&
          existing.environment ===
            input.environment &&
          existing.provider === provider;

        if (!sameRequest) {
          throw new Error(
            `Idempotency key already belongs to a different deployment request: ${idempotencyKey}`
          );
        }

        return existing;
      }
    }

    throw error;
  }
}

export async function getAgentDeployment(
  organizationId: string,
  deploymentId: string
): Promise<AgentDeployment | null> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_deployments
      WHERE organization_id = $1
        AND id = $2
      LIMIT 1
    `,
    [organizationId, deploymentId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapDeployment(
    result.rows[0]
  );
}

export async function getAgentDeploymentByIdempotencyKey(
  organizationId: string,
  idempotencyKey: string
): Promise<AgentDeployment | null> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_deployments
      WHERE organization_id = $1
        AND idempotency_key = $2
      LIMIT 1
    `,
    [organizationId, idempotencyKey]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapDeployment(
    result.rows[0]
  );
}

export async function listAgentDeployments(
  organizationId: string,
  agentId: string
): Promise<AgentDeployment[]> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_deployments
      WHERE organization_id = $1
        AND agent_id = $2
      ORDER BY created_at DESC
    `,
    [organizationId, agentId]
  );

  return result.rows.map(
    mapDeployment
  );
}

export async function updateAgentDeploymentStatus(
  organizationId: string,
  deploymentId: string,
  nextStatus: DeploymentStatus
): Promise<AgentDeployment | null> {
  const existing =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!existing) {
    return null;
  }

  assertValidDeploymentStatusTransition(
    existing.status,
    nextStatus
  );

  if (existing.status === nextStatus) {
    return existing;
  }

  const startedAt =
    nextStatus === "active"
      ? new Date()
      : existing.startedAt;

  const stoppedAt =
    nextStatus === "stopped" ||
    nextStatus === "rolled_back"
      ? new Date()
      : existing.stoppedAt;

  const result = await db.query(
    `
      UPDATE agent_deployments
      SET
        status = $3,
        started_at = $4,
        stopped_at = $5
      WHERE organization_id = $1
        AND id = $2
        AND status = $6
      RETURNING *
    `,
    [
      organizationId,
      deploymentId,
      nextStatus,
      startedAt,
      stoppedAt,
      existing.status,
    ]
  );

  if (result.rows.length > 0) {
    return mapDeployment(
      result.rows[0]
    );
  }

  const current =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!current) {
    return null;
  }

  throw new Error(
    `Deployment state changed concurrently: expected ${existing.status}, found ${current.status}`
  );
}

export async function updateAgentDeploymentHealth(
  organizationId: string,
  deploymentId: string,
  input: {
    status: DeploymentHealthStatus;
    message?: string | null;
    checkedAt?: Date;
  }
): Promise<AgentDeployment | null> {
  const checkedAt =
    input.checkedAt ?? new Date();

  const result = await db.query(
    `
      UPDATE agent_deployments
      SET
        health_status = $3,
        health_message = $4,
        last_health_check_at = $5
      WHERE organization_id = $1
        AND id = $2
      RETURNING *
    `,
    [
      organizationId,
      deploymentId,
      input.status,
      input.message ?? null,
      checkedAt,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapDeployment(
    result.rows[0]
  );
}