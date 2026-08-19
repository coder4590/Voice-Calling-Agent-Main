import { randomUUID } from "node:crypto";

import { db } from "../../db/postgres/client";
import type {
  OperationalEvent,
  OperationalEventLevel,
} from "./types";

function mapOperationalEvent(
  row: any
): OperationalEvent {
  return {
    id: row.id,

    organizationId:
      row.organization_id ?? null,

    agentId:
      row.agent_id ?? null,

    revisionId:
      row.revision_id ?? null,

    deploymentId:
      row.deployment_id ?? null,

    callId:
      row.call_id ?? null,

    correlationId:
      row.correlation_id,

    level:
      row.level,

    eventType:
      row.event_type,

    message:
      row.message,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

export async function createOperationalEvent(
  input: {
    organizationId?: string | null;

    agentId?: string | null;
    revisionId?: string | null;
    deploymentId?: string | null;
    callId?: string | null;

    correlationId?: string;

    level: OperationalEventLevel;

    eventType: string;
    message: string;

    metadata?: Record<string, unknown>;
  }
): Promise<OperationalEvent> {
  const correlationId =
    input.correlationId ??
    randomUUID();

  const result =
    await db.query(
      `
        INSERT INTO operational_events (
          organization_id,
          agent_id,
          revision_id,
          deployment_id,
          call_id,
          correlation_id,
          level,
          event_type,
          message,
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
          $10
        )
        RETURNING *
      `,
      [
        input.organizationId ??
          null,
        input.agentId ??
          null,
        input.revisionId ??
          null,
        input.deploymentId ??
          null,
        input.callId ??
          null,
        correlationId,
        input.level,
        input.eventType,
        input.message,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapOperationalEvent(
    result.rows[0]
  );
}

export function createCorrelationId():
  string {
  return randomUUID();
}

export async function listOperationalEvents(
  organizationId: string,
  options?: {
    correlationId?: string;
    callId?: string;
    deploymentId?: string;
    level?: OperationalEventLevel;
    limit?: number;
  }
): Promise<OperationalEvent[]> {
  const limit =
    Math.min(
      Math.max(
        options?.limit ?? 100,
        1
      ),
      500
    );

  const result =
    await db.query(
      `
        SELECT *
        FROM operational_events
        WHERE organization_id = $1
          AND (
            $2::text IS NULL
            OR correlation_id = $2
          )
          AND (
            $3::uuid IS NULL
            OR call_id = $3
          )
          AND (
            $4::uuid IS NULL
            OR deployment_id = $4
          )
          AND (
            $5::text IS NULL
            OR level = $5
          )
        ORDER BY
          created_at DESC,
          id DESC
        LIMIT $6
      `,
      [
        organizationId,
        options?.correlationId ??
          null,
        options?.callId ??
          null,
        options?.deploymentId ??
          null,
        options?.level ??
          null,
        limit,
      ]
    );

  return result.rows.map(
    mapOperationalEvent
  );
}
