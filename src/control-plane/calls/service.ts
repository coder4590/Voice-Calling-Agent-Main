import { db } from "../../db/postgres/client";
import {
  createOperationalEvent,
} from "../operations/service";

export type CallDirection =
  | "inbound"
  | "outbound";

export type CallStatus =
  | "active"
  | "completed"
  | "failed";

export type Call = {
  id: string;

  organizationId: string;
  agentId: string;
  revisionId: string;
  deploymentId: string;

  provider: string;

  direction: CallDirection;

  callerNumber: string | null;
  destinationNumber: string | null;

  status: CallStatus;

  startedAt: Date;
  answeredAt: Date | null;
  endedAt: Date | null;

  failureCode: string | null;
  failureMessage: string | null;

  createdAt: Date;
  updatedAt: Date;
};

export type CreateCallInput = {
  organizationId: string;
  agentId: string;
  revisionId: string;
  deploymentId: string;

  provider: string;

  direction?: CallDirection;

  callerNumber?: string | null;
  destinationNumber?: string | null;

  startedAt?: Date;
};

function mapCall(row: any): Call {
  return {
    id: row.id,

    organizationId:
      row.organization_id,

    agentId:
      row.agent_id,

    revisionId:
      row.revision_id,

    deploymentId:
      row.deployment_id,

    provider:
      row.provider,

    direction:
      row.direction,

    callerNumber:
      row.caller_number ?? null,

    destinationNumber:
      row.destination_number ?? null,

    status:
      row.status,

    startedAt:
      row.started_at,

    answeredAt:
      row.answered_at ?? null,

    endedAt:
      row.ended_at ?? null,

    failureCode:
      row.failure_code ?? null,

    failureMessage:
      row.failure_message ?? null,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

export async function createCall(
  input: CreateCallInput
): Promise<Call> {
  const provider =
    input.provider.trim();

  if (!provider) {
    throw new Error(
      "Call provider is required"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO calls (
          organization_id,
          agent_id,
          revision_id,
          deployment_id,
          provider,
          direction,
          caller_number,
          destination_number,
          started_at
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
          COALESCE($9, NOW())
        )
        RETURNING *
      `,
      [
        input.organizationId,
        input.agentId,
        input.revisionId,
        input.deploymentId,
        provider,
        input.direction ??
          "inbound",
        input.callerNumber ??
          null,
        input.destinationNumber ??
          null,
        input.startedAt ??
          null,
      ]
    );

  const call =
    mapCall(
      result.rows[0]
    );

  await createOperationalEvent({
    organizationId:
      call.organizationId,
    agentId:
      call.agentId,
    revisionId:
      call.revisionId,
    deploymentId:
      call.deploymentId,
    callId:
      call.id,
    level:
      "info",
    eventType:
      "call.created",
    message:
      "Canonical call created",
    metadata: {
      provider:
        call.provider,
      direction:
        call.direction,
      callerNumber:
        call.callerNumber,
      destinationNumber:
        call.destinationNumber,
    },
  });

  return call;
}

export async function getCall(
  organizationId: string,
  callId: string
): Promise<Call | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM calls
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        callId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  const call =
    mapCall(
      result.rows[0]
    );

  await createOperationalEvent({
    organizationId:
      call.organizationId,
    agentId:
      call.agentId,
    revisionId:
      call.revisionId,
    deploymentId:
      call.deploymentId,
    callId:
      call.id,
    level:
      "info",
    eventType:
      "call.completed",
    message:
      "Canonical call completed",
    metadata: {
      endedAt:
        call.endedAt,
      durationSeconds:
        call.endedAt
          ? Math.max(
              0,
              Math.round(
                (
                  call.endedAt.getTime() -
                  call.startedAt.getTime()
                ) / 1000
              )
            )
          : null,
    },
  });

  return call;
}

export async function listCalls(
  organizationId: string
): Promise<Call[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM calls
        WHERE organization_id = $1
        ORDER BY
  started_at DESC,
  id DESC
      `,
      [organizationId]
    );

  return result.rows.map(
    mapCall
  );
}

export async function markCallAnswered(
  organizationId: string,
  callId: string,
  answeredAt: Date = new Date()
): Promise<Call | null> {
  const result =
    await db.query(
      `
        UPDATE calls
        SET
          answered_at = GREATEST(
            $3,
            started_at
          ),
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
          AND status = 'active'
          AND answered_at IS NULL
        RETURNING *
      `,
      [
        organizationId,
        callId,
        answeredAt,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  const call =
    mapCall(
      result.rows[0]
    );

  await createOperationalEvent({
    organizationId:
      call.organizationId,
    agentId:
      call.agentId,
    revisionId:
      call.revisionId,
    deploymentId:
      call.deploymentId,
    callId:
      call.id,
    level:
      "info",
    eventType:
      "call.answered",
    message:
      "Canonical call answered",
    metadata: {
      answeredAt:
        call.answeredAt,
    },
  });

  return call;
}

export async function completeCall(
  organizationId: string,
  callId: string,
  endedAt: Date = new Date()
): Promise<Call | null> {
  const result =
    await db.query(
      `
        UPDATE calls
        SET
          status = 'completed',
          ended_at = GREATEST(
  $3,
  started_at
),
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
          AND status = 'active'
        RETURNING *
      `,
      [
        organizationId,
        callId,
        endedAt,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  const call =
    mapCall(
      result.rows[0]
    );

  await createOperationalEvent({
    organizationId:
      call.organizationId,
    agentId:
      call.agentId,
    revisionId:
      call.revisionId,
    deploymentId:
      call.deploymentId,
    callId:
      call.id,
    level:
      "info",
    eventType:
      "call.completed",
    message:
      "Canonical call completed",
    metadata: {
      endedAt:
        call.endedAt,
      answeredAt:
        call.answeredAt,
      durationSeconds:
        call.endedAt
          ? Math.max(
              0,
              Math.round(
                (
                  call.endedAt.getTime() -
                  call.startedAt.getTime()
                ) / 1000
              )
            )
          : null,
    },
  });

  return call;
}

export async function failCall(
  organizationId: string,
  callId: string,
  failureCode: string,
  failureMessage: string,
  endedAt: Date = new Date()
): Promise<Call | null> {
  const normalizedCode =
    failureCode.trim();

  if (!normalizedCode) {
    throw new Error(
      "Call failure code is required"
    );
  }

  const normalizedMessage =
    failureMessage.trim();

  const result =
    await db.query(
      `
        UPDATE calls
        SET
          status = 'failed',
          ended_at = $3,
          failure_code = $4,
          failure_message = $5,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
          AND status = 'active'
        RETURNING *
      `,
      [
        organizationId,
        callId,
        endedAt,
        normalizedCode,
        normalizedMessage ||
          null,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCall(
    result.rows[0]
  );
}