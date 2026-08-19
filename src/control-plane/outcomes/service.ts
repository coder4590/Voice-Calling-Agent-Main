import { db } from "../../db/postgres/client";
import {
  createAuditEvent,
} from "../audit/service";
import type {
  CallOutcome,
  OutcomeCategory,
  OutcomeDefinition,
  OutcomeSource,
} from "./types";

function mapOutcomeDefinition(
  row: any
): OutcomeDefinition {
  return {
    id: row.id,
    organizationId:
      row.organization_id ?? null,
    key: row.key,
    name: row.name,
    description:
      row.description ?? null,
    category:
      row.category,
    isSystem:
      row.is_system,
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

function mapCallOutcome(
  row: any
): CallOutcome {
  return {
    id: row.id,
    organizationId:
      row.organization_id,
    callId:
      row.call_id,
    outcomeDefinitionId:
      row.outcome_definition_id,
    source:
      row.source,
    confidence:
      row.confidence === null
        ? null
        : Number(row.confidence),
    metadata:
      row.metadata ?? {},
    createdAt:
      row.created_at,
    updatedAt:
      row.updated_at,
  };
}

export async function createOutcomeDefinition(
  input: {
    organizationId?: string | null;
    key: string;
    name: string;
    description?: string | null;
    category: OutcomeCategory;
    isSystem?: boolean;
  }
): Promise<OutcomeDefinition> {
  const key =
    input.key.trim();

  const name =
    input.name.trim();

  if (!key) {
    throw new Error(
      "Outcome key is required"
    );
  }

  if (!name) {
    throw new Error(
      "Outcome name is required"
    );
  }

  const isSystem =
    input.isSystem ?? false;

  const organizationId =
    isSystem
      ? null
      : input.organizationId ?? null;

  if (!isSystem && !organizationId) {
    throw new Error(
      "Organization is required for custom outcomes"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO outcome_definitions (
          organization_id,
          key,
          name,
          description,
          category,
          is_system
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6
        )
        RETURNING *
      `,
      [
        organizationId,
        key,
        name,
        input.description ??
          null,
        input.category,
        isSystem,
      ]
    );

  return mapOutcomeDefinition(
    result.rows[0]
  );
}

export async function getOutcomeDefinition(
  organizationId: string,
  outcomeDefinitionId: string
): Promise<OutcomeDefinition | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM outcome_definitions
        WHERE id = $1
          AND (
            is_system = TRUE
            OR organization_id = $2
          )
        LIMIT 1
      `,
      [
        outcomeDefinitionId,
        organizationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapOutcomeDefinition(
    result.rows[0]
  );
}

export async function assignCallOutcome(
  input: {
    organizationId: string;
    callId: string;
    outcomeDefinitionId: string;
    source: OutcomeSource;
    confidence?: number | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CallOutcome> {
  if (
    input.confidence !== undefined &&
    input.confidence !== null &&
    (
      input.confidence < 0 ||
      input.confidence > 1
    )
  ) {
    throw new Error(
      "Outcome confidence must be between 0 and 1"
    );
  }

  const definition =
    await getOutcomeDefinition(
      input.organizationId,
      input.outcomeDefinitionId
    );

  if (!definition) {
    throw new Error(
      "Outcome definition not found"
    );
  }

  const result =
    await db.query(
      `
        INSERT INTO call_outcomes (
          organization_id,
          call_id,
          outcome_definition_id,
          source,
          confidence,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6
        )
        ON CONFLICT (call_id)
        DO UPDATE SET
          outcome_definition_id =
            EXCLUDED.outcome_definition_id,
          source =
            EXCLUDED.source,
          confidence =
            EXCLUDED.confidence,
          metadata =
            EXCLUDED.metadata,
          updated_at =
            NOW()
        RETURNING *
      `,
      [
        input.organizationId,
        input.callId,
        input.outcomeDefinitionId,
        input.source,
        input.confidence ??
          null,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  const outcome =
    mapCallOutcome(
      result.rows[0]
    );

  await createAuditEvent({
    organizationId:
      input.organizationId,
    action:
      input.source === "manual"
        ? "outcome.updated"
        : "outcome.assigned",
    metadata: {
      callId:
        input.callId,
      outcomeId:
        outcome.id,
      outcomeDefinitionId:
        outcome.outcomeDefinitionId,
      source:
        input.source,
      confidence:
        input.confidence ?? null,
      metadata:
        input.metadata ?? {},
    },
  });

  return outcome;
}

export async function getCallOutcome(
  organizationId: string,
  callId: string
): Promise<CallOutcome | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM call_outcomes
        WHERE organization_id = $1
          AND call_id = $2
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

  return mapCallOutcome(
    result.rows[0]
  );
}


export async function updateCallOutcome(
  input: {
    organizationId: string;
    callId: string;
    outcomeDefinitionId: string;
    source: OutcomeSource;
    confidence?: number | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CallOutcome> {
  return assignCallOutcome(input);
}

export async function deleteCallOutcome(
  organizationId: string,
  callId: string
): Promise<boolean> {
  const result =
    await db.query(
      `
        DELETE FROM call_outcomes
        WHERE organization_id = $1
          AND call_id = $2
        RETURNING id
      `,
      [
        organizationId,
        callId,
      ]
    );

  return result.rows.length > 0;
}


export async function findOutcomeDefinitionByKey(
  organizationId: string,
  key: string
): Promise<OutcomeDefinition | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM outcome_definitions
        WHERE key = $1
          AND (
            is_system = TRUE
            OR organization_id = $2
          )
        ORDER BY
          CASE
            WHEN is_system = TRUE THEN 0
            ELSE 1
          END
        LIMIT 1
      `,
      [
        key.trim(),
        organizationId,
      ]
    );

  if (result.rows.length === 0) {
    return null;
  }

  return mapOutcomeDefinition(
    result.rows[0]
  );
}


export type CallOutcomeAnalyticsRow = {
  organizationId: string;
  callId: string;
  agentId: string;
  revisionId: string;
  deploymentId: string;
  outcomeDefinitionId: string;
  outcomeKey: string;
  outcomeCategory: OutcomeCategory;
  source: OutcomeSource;
  confidence: number | null;
  callStatus: string;
  startedAt: Date;
  endedAt: Date | null;
  createdAt: Date;
};

export async function getCallOutcomeAnalyticsRow(
  organizationId: string,
  callId: string
): Promise<CallOutcomeAnalyticsRow | null> {
  const result =
    await db.query(
      `
        SELECT
          co.organization_id,
          co.call_id,
          c.agent_id,
          c.revision_id,
          c.deployment_id,
          co.outcome_definition_id,
          od.key AS outcome_key,
          od.category AS outcome_category,
          co.source,
          co.confidence,
          c.status AS call_status,
          c.started_at,
          c.ended_at,
          co.created_at
        FROM call_outcomes co
        INNER JOIN calls c
          ON c.id = co.call_id
         AND c.organization_id = co.organization_id
        INNER JOIN outcome_definitions od
          ON od.id = co.outcome_definition_id
        WHERE co.organization_id = $1
          AND co.call_id = $2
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

  const row =
    result.rows[0];

  return {
    organizationId:
      row.organization_id,
    callId:
      row.call_id,
    agentId:
      row.agent_id,
    revisionId:
      row.revision_id,
    deploymentId:
      row.deployment_id,
    outcomeDefinitionId:
      row.outcome_definition_id,
    outcomeKey:
      row.outcome_key,
    outcomeCategory:
      row.outcome_category,
    source:
      row.source,
    confidence:
      row.confidence === null
        ? null
        : Number(row.confidence),
    callStatus:
      row.call_status,
    startedAt:
      row.started_at,
    endedAt:
      row.ended_at ?? null,
    createdAt:
      row.created_at,
  };
}
