import { db } from "../../db/postgres/client";
import type { RuntimeProviderKey } from "../../runtime/providers/types";
import { findRuntimeProvider } from "../../runtime/providers/registry";
import {
  getAgentRevisionById,
  type AgentRevision,
} from "./revision-service";

export type TestExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed";

export type TestExecution = {
  id: string;

  organizationId: string;
  agentId: string;
  revisionId: string;

  provider: RuntimeProviderKey;
  runtimeProfile: string;

  status: TestExecutionStatus;

  createdBy: string | null;
  createdAt: Date;

  metadata: Record<string, unknown>;
};

function mapTestExecution(
  row: any
): TestExecution {
  return {
    id: row.id,

    organizationId:
      row.organization_id,

    agentId: row.agent_id,

    revisionId:
      row.revision_id,

    provider: row.provider,

    runtimeProfile:
      row.runtime_profile,

    status: row.status,

    createdBy:
      row.created_by ?? null,

    createdAt:
      row.created_at,

    metadata:
      row.metadata,
  };
}

export async function createTestExecution(
  organizationId: string,
  agentId: string,
  revisionId: string,
  provider: RuntimeProviderKey,
  createdBy?: string | null,
  metadata?: Record<string, unknown>
): Promise<TestExecution> {
  const runtimeProvider =
    findRuntimeProvider(provider);

  if (!runtimeProvider) {
    throw new Error(
      `Runtime provider is not registered: ${provider}`
    );
  }

  if (runtimeProvider.status !== "active") {
    throw new Error(
      `Runtime provider is not active: ${provider}`
    );
  }

  const revision =
    await getAgentRevisionById(
      organizationId,
      agentId,
      revisionId
    );

  if (!revision) {
    throw new Error(
      `Revision not found: ${revisionId}`
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO test_executions (
          organization_id,
          agent_id,
          revision_id,
          provider,
          runtime_profile,
          status,
          created_by,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          'pending',
          $6,
          $7
        )
        RETURNING *
      `,
      [
        organizationId,
        agentId,
        revision.id,
        runtimeProvider.key,
        revision.runtimeProfile,
        createdBy ?? null,
        JSON.stringify(
          metadata ?? {}
        ),
      ]
    );

  return mapTestExecution(
    result.rows[0]
  );
}

export async function getTestExecution(
  organizationId: string,
  executionId: string
): Promise<TestExecution | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM test_executions
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        executionId,
      ]
    );

  if (result.rows.length === 0) {
    return null;
  }

  return mapTestExecution(
    result.rows[0]
  );
}

export async function listTestExecutions(
  organizationId: string,
  agentId: string
): Promise<TestExecution[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM test_executions
        WHERE organization_id = $1
          AND agent_id = $2
        ORDER BY created_at DESC
      `,
      [
        organizationId,
        agentId,
      ]
    );

  return result.rows.map(
    mapTestExecution
  );
}

export async function updateTestExecutionStatus(
  organizationId: string,
  executionId: string,
  nextStatus: TestExecutionStatus
): Promise<TestExecution | null> {
  const existing =
    await getTestExecution(
      organizationId,
      executionId
    );

  if (!existing) {
    return null;
  }

  const allowedTransitions:
    Record<
      TestExecutionStatus,
      readonly TestExecutionStatus[]
    > = {
      pending: ["running", "failed"],
      running: ["completed", "failed"],
      completed: [],
      failed: [],
    };

  if (
    existing.status !== nextStatus &&
    !allowedTransitions[
      existing.status
    ].includes(nextStatus)
  ) {
    throw new Error(
      `Invalid test execution status transition: ${existing.status} -> ${nextStatus}`
    );
  }

  if (
    existing.status === nextStatus
  ) {
    return existing;
  }

  const result =
    await db.query(
      `
        UPDATE test_executions
        SET status = $3
        WHERE organization_id = $1
          AND id = $2
          AND status = $4
        RETURNING *
      `,
      [
        organizationId,
        executionId,
        nextStatus,
        existing.status,
      ]
    );

  if (result.rows.length > 0) {
    return mapTestExecution(
      result.rows[0]
    );
  }

  const current =
    await getTestExecution(
      organizationId,
      executionId
    );

  if (!current) {
    return null;
  }

  throw new Error(
    `Test execution state changed concurrently: expected ${existing.status}, found ${current.status}`
  );
}
