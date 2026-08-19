import { db } from "../../db/postgres/client";

import type {
  UsageAggregateRow,
  UsageEvent,
  UsageHistoryQuery,
  UsageMeasurementQuality,
  UsageMetric,
  UsageReconciliationResult,
  UsageSummary,
} from "./types";

function mapUsageEvent(
  row: any
): UsageEvent {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    agentId:
      row.agent_id ?? null,

    revisionId:
      row.revision_id ?? null,

    deploymentId:
      row.deployment_id ?? null,

    callId:
      row.call_id ?? null,

    provider:
      row.provider ?? null,

    metric:
      row.metric,

    unit:
      row.unit,

    quantity:
      Number(row.quantity),

    measurementQuality:
      row.measurement_quality,

    source:
      row.source,

    metadata:
      row.metadata ?? {},

    recordedAt:
      row.recorded_at,

    idempotencyKey:
      row.idempotency_key ?? null,
  };
}

export async function recordUsageEvent(
  input: {
    organizationId: string;

    agentId?: string | null;
    revisionId?: string | null;
    deploymentId?: string | null;
    callId?: string | null;

    provider?: string | null;

    metric: UsageMetric;

    unit: string;

    quantity: number;

    measurementQuality?:
      UsageMeasurementQuality;

    source: string;

    idempotencyKey?: string | null;

    metadata?: Record<string, unknown>;
  }
): Promise<UsageEvent> {
  if (
    !Number.isFinite(
      input.quantity
    ) ||
    input.quantity < 0
  ) {
    throw new Error(
      "Usage quantity must be a non-negative finite number"
    );
  }

  if (!input.unit.trim()) {
    throw new Error(
      "Usage unit is required"
    );
  }

  if (!input.source.trim()) {
    throw new Error(
      "Usage source is required"
    );
  }

  const idempotencyKey =
    input.idempotencyKey ??
    (
      input.callId
        ? `${input.source}:${input.callId}:${input.metric}`
        : null
    );

  const result =
    await db.query(
      `
        INSERT INTO usage_events (
          organization_id,
          agent_id,
          revision_id,
          deployment_id,
          call_id,
          provider,
          metric,
          unit,
          quantity,
          measurement_quality,
          source,
          metadata,
          idempotency_key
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
          $12,
          $13
        )
        ON CONFLICT (
          organization_id,
          idempotency_key
        )
        WHERE idempotency_key IS NOT NULL
        DO UPDATE SET
          recorded_at =
            usage_events.recorded_at
        RETURNING *
      `,
      [
        input.organizationId,
        input.agentId ?? null,
        input.revisionId ?? null,
        input.deploymentId ?? null,
        input.callId ?? null,
        input.provider ?? null,
        input.metric,
        input.unit.trim(),
        input.quantity,
        input.measurementQuality ??
          "measured",
        input.source.trim(),
        JSON.stringify(
          input.metadata ?? {}
        ),
        idempotencyKey,
      ]
    );

  return mapUsageEvent(
    result.rows[0]
  );
}

export async function recordCallDurationUsage(
  input: {
    organizationId: string;
    agentId: string;
    revisionId: string;
    deploymentId: string;
    callId: string;
    provider: string;
    startedAt: Date;
    endedAt: Date;
  }
): Promise<UsageEvent> {
  const quantity =
    Math.max(
      0,
      (
        input.endedAt.getTime() -
        input.startedAt.getTime()
      ) / 1000
    );

  return recordUsageEvent({
    organizationId:
      input.organizationId,

    agentId:
      input.agentId,

    revisionId:
      input.revisionId,

    deploymentId:
      input.deploymentId,

    callId:
      input.callId,

    provider:
      input.provider,

    metric:
      "call_duration",

    unit:
      "seconds",

    quantity,

    measurementQuality:
      "measured",

    source:
      "canonical_call",

    metadata: {
      startedAt:
        input.startedAt.toISOString(),

      endedAt:
        input.endedAt.toISOString(),
    },
  });
}

export async function recordRuntimeConsumption(
  input: {
    organizationId: string;

    agentId: string;
    revisionId: string;
    deploymentId: string;
    callId: string;

    provider: string;

    inputTokens: number;
    outputTokens: number;
    totalTokens: number;

    measurementQuality?:
      UsageMeasurementQuality;
  }
): Promise<UsageEvent[]> {
  const quality =
    input.measurementQuality ??
    "estimated";

  const base = {
    organizationId:
      input.organizationId,

    agentId:
      input.agentId,

    revisionId:
      input.revisionId,

    deploymentId:
      input.deploymentId,

    callId:
      input.callId,

    provider:
      input.provider,

    measurementQuality:
      quality,

    source:
      "runtime_call_telemetry",
  } as const;

  return Promise.all([
    recordUsageEvent({
      ...base,
      metric:
        "input_tokens",
      unit:
        "tokens",
      quantity:
        input.inputTokens,
      metadata: {
        tokenType:
          "input",
      },
    }),

    recordUsageEvent({
      ...base,
      metric:
        "output_tokens",
      unit:
        "tokens",
      quantity:
        input.outputTokens,
      metadata: {
        tokenType:
          "output",
      },
    }),

    recordUsageEvent({
      ...base,
      metric:
        "total_tokens",
      unit:
        "tokens",
      quantity:
        input.totalTokens,
      metadata: {
        tokenType:
          "total",
      },
    }),
  ]);
}


export async function getUsageByProvider(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageAggregateRow[]> {
  const result = await db.query(
    `
      SELECT
        COALESCE(provider, 'unknown') AS dimension,
        metric,
        unit,
        COALESCE(SUM(quantity), 0) AS quantity,
        COUNT(*) AS event_count
      FROM usage_events
      WHERE organization_id = $1
        AND recorded_at >= $2
        AND recorded_at < $3
      GROUP BY
        COALESCE(provider, 'unknown'),
        metric,
        unit
      ORDER BY
        dimension ASC,
        metric ASC,
        unit ASC
    `,
    [
      organizationId,
      from,
      to,
    ]
  );

  return result.rows.map((row) => ({
    dimension: row.dimension,
    metric: row.metric,
    unit: row.unit,
    quantity: Number(row.quantity),
    eventCount: Number(row.event_count),
  }));
}


export async function getUsageByMetric(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageAggregateRow[]> {
  const result = await db.query(
    `
      SELECT
        metric AS dimension,
        metric,
        unit,
        COALESCE(SUM(quantity), 0) AS quantity,
        COUNT(*) AS event_count
      FROM usage_events
      WHERE organization_id = $1
        AND recorded_at >= $2
        AND recorded_at < $3
      GROUP BY
        metric,
        unit
      ORDER BY
        metric ASC,
        unit ASC
    `,
    [
      organizationId,
      from,
      to,
    ]
  );

  return result.rows.map((row) => ({
    dimension: row.dimension,
    metric: row.metric,
    unit: row.unit,
    quantity: Number(row.quantity),
    eventCount: Number(row.event_count),
  }));
}


export async function getUsageByAgent(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageAggregateRow[]> {
  const result = await db.query(
    `
      SELECT
        agent_id::text AS dimension,
        metric,
        unit,
        COALESCE(SUM(quantity), 0) AS quantity,
        COUNT(*) AS event_count
      FROM usage_events
      WHERE organization_id = $1
        AND agent_id IS NOT NULL
        AND recorded_at >= $2
        AND recorded_at < $3
      GROUP BY
        agent_id,
        metric,
        unit
      ORDER BY
        dimension ASC,
        metric ASC,
        unit ASC
    `,
    [
      organizationId,
      from,
      to,
    ]
  );

  return result.rows.map((row) => ({
    dimension: row.dimension,
    metric: row.metric,
    unit: row.unit,
    quantity: Number(row.quantity),
    eventCount: Number(row.event_count),
  }));
}


export async function getUsageByDeployment(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageAggregateRow[]> {
  const result = await db.query(
    `
      SELECT
        deployment_id::text AS dimension,
        metric,
        unit,
        COALESCE(SUM(quantity), 0) AS quantity,
        COUNT(*) AS event_count
      FROM usage_events
      WHERE organization_id = $1
        AND deployment_id IS NOT NULL
        AND recorded_at >= $2
        AND recorded_at < $3
      GROUP BY
        deployment_id,
        metric,
        unit
      ORDER BY
        dimension ASC,
        metric ASC,
        unit ASC
    `,
    [
      organizationId,
      from,
      to,
    ]
  );

  return result.rows.map((row) => ({
    dimension: row.dimension,
    metric: row.metric,
    unit: row.unit,
    quantity: Number(row.quantity),
    eventCount: Number(row.event_count),
  }));
}


export async function getOrganizationUsageSummary(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageSummary> {
  const result = await db.query(
    `
      SELECT
        COUNT(*) AS event_count,
        COALESCE(SUM(quantity), 0) AS total_quantity
      FROM usage_events
      WHERE organization_id = $1
        AND recorded_at >= $2
        AND recorded_at < $3
    `,
    [
      organizationId,
      from,
      to,
    ]
  );

  const row =
    result.rows[0];

  return {
    eventCount:
      Number(
        row?.event_count ?? 0
      ),
    totalQuantity:
      Number(
        row?.total_quantity ?? 0
      ),
  };
}

export async function listUsageEvents(
  organizationId: string,
  query: UsageHistoryQuery
): Promise<UsageEvent[]> {
  const limit = Math.min(
    Math.max(
      query.limit ?? 100,
      1
    ),
    500
  );

  const offset = Math.max(
    query.offset ?? 0,
    0
  );

  const result =
    await db.query(
      `
        SELECT *
        FROM usage_events
        WHERE organization_id = $1
          AND recorded_at >= $2
          AND recorded_at < $3
          AND ($4::text IS NULL OR metric = $4)
          AND ($5::text IS NULL OR provider = $5)
          AND ($6::uuid IS NULL OR agent_id = $6)
          AND ($7::uuid IS NULL OR deployment_id = $7)
          AND ($8::uuid IS NULL OR call_id = $8)
        ORDER BY
          recorded_at DESC,
          id DESC
        LIMIT $9
        OFFSET $10
      `,
      [
        organizationId,
        query.from,
        query.to,
        query.metric ?? null,
        query.provider ?? null,
        query.agentId ?? null,
        query.deploymentId ?? null,
        query.callId ?? null,
        limit,
        offset,
      ]
    );

  return result.rows.map(
    mapUsageEvent
  );
}


export async function reconcileCallDurationUsage(
  organizationId: string,
  from: Date,
  to: Date
): Promise<UsageReconciliationResult> {
  const result =
    await db.query(
      `
        WITH expected AS (
          SELECT
            id AS call_id,
            ROUND(
              (
                EXTRACT(
                  EPOCH FROM (
                    ended_at - started_at
                  )
                ) * 1000
              )::numeric
            ) / 1000
              AS expected_duration_seconds
          FROM calls
          WHERE organization_id = $1
            AND started_at >= $2
            AND started_at < $3
            AND ended_at IS NOT NULL
        ),

        recorded AS (
          SELECT
            call_id,
            COALESCE(
              SUM(quantity),
              0
            )::double precision
              AS recorded_duration_seconds
          FROM usage_events
          WHERE organization_id = $1
            AND metric = 'call_duration'
            AND unit = 'seconds'
            AND call_id IS NOT NULL
          GROUP BY call_id
        )

        SELECT
          e.call_id,
          e.expected_duration_seconds,
          COALESCE(
            r.recorded_duration_seconds,
            0
          ) AS recorded_duration_seconds
        FROM expected e
        LEFT JOIN recorded r
          ON r.call_id = e.call_id
      `,
      [
        organizationId,
        from,
        to,
      ]
    );

  const mismatches =
    result.rows
      .map((row) => {
        const expected =
          Number(
            row.expected_duration_seconds
          );

        const recorded =
          Number(
            row.recorded_duration_seconds
          );

        return {
          callId:
            row.call_id,
          expectedDurationSeconds:
            expected,
          recordedDurationSeconds:
            recorded,
          deltaSeconds:
            recorded - expected,
        };
      })
      .filter(
        (row) =>
          Math.abs(
            row.deltaSeconds
          ) > 0.001000001
      );

  return {
    organizationId,
    from,
    to,
    checkedCalls:
      result.rows.length,
    matchedCalls:
      result.rows.length -
      mismatches.length,
    mismatchedCalls:
      mismatches.length,
    mismatches,
  };
}
