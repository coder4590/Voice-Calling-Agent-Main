import { db } from "../../db/postgres/client";

import type {
  AnalyticsPeriod,
  AnswerRateMetric,
  CallVolumeMetric,
  CompletionRateMetric,
  FailureRateMetric,
  AverageCallDurationMetric,
  AgentUtilizationMetric,
  DeploymentHealthMetric,
  OutcomeAggregationMetric,
  CallDimensionMetric,
  TimeSeriesCallMetric,
  AnalyticsDimensionQuery,
} from "./types";

export async function getCallVolume(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<CallVolumeMetric> {
  const result =
    await db.query<{
      total_calls: string;
      inbound_calls: string;
      outbound_calls: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint AS total_calls,
          COUNT(*) FILTER (
            WHERE direction = 'inbound'
          )::bigint AS inbound_calls,
          COUNT(*) FILTER (
            WHERE direction = 'outbound'
          )::bigint AS outbound_calls
        FROM calls
        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  const row =
    result.rows[0];

  return {
    totalCalls:
      Number(row?.total_calls ?? 0),
    inboundCalls:
      Number(row?.inbound_calls ?? 0),
    outboundCalls:
      Number(row?.outbound_calls ?? 0),
  };
}

export async function getAnswerRate(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<AnswerRateMetric> {
  const result =
    await db.query<{
      total_calls: string;
      answered_calls: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint AS total_calls,
          COUNT(*) FILTER (
            WHERE answered_at IS NOT NULL
          )::bigint AS answered_calls
        FROM calls
        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  const totalCalls =
    Number(
      result.rows[0]?.total_calls ?? 0
    );

  const answeredCalls =
    Number(
      result.rows[0]?.answered_calls ?? 0
    );

  return {
    totalCalls,
    answeredCalls,
    answerRate:
      totalCalls === 0
        ? null
        : answeredCalls /
          totalCalls,
  };
}


export async function getCompletionRate(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<CompletionRateMetric> {
  const result =
    await db.query<{
      total_calls: string;
      completed_calls: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint AS total_calls,
          COUNT(*) FILTER (
            WHERE status = 'completed'
          )::bigint AS completed_calls
        FROM calls
        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  const totalCalls =
    Number(
      result.rows[0]?.total_calls ?? 0
    );

  const completedCalls =
    Number(
      result.rows[0]?.completed_calls ?? 0
    );

  return {
    totalCalls,
    completedCalls,
    completionRate:
      totalCalls === 0
        ? null
        : completedCalls / totalCalls,
  };
}


export async function getFailureRate(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<FailureRateMetric> {
  const result =
    await db.query<{
      total_calls: string;
      failed_calls: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint AS total_calls,
          COUNT(*) FILTER (
            WHERE status = 'failed'
          )::bigint AS failed_calls
        FROM calls
        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  const totalCalls =
    Number(
      result.rows[0]?.total_calls ?? 0
    );

  const failedCalls =
    Number(
      result.rows[0]?.failed_calls ?? 0
    );

  return {
    totalCalls,
    failedCalls,
    failureRate:
      totalCalls === 0
        ? null
        : failedCalls / totalCalls,
  };
}


export async function getAverageCallDuration(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<AverageCallDurationMetric> {
  const result =
    await db.query<{
      eligible_calls: string;
      total_duration_seconds: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint AS eligible_calls,
          COALESCE(
            SUM(
              EXTRACT(
                EPOCH FROM (
                  ended_at - started_at
                )
              )
            ),
            0
          )::double precision AS total_duration_seconds
        FROM calls
        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3
          AND ended_at IS NOT NULL
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  const eligibleCalls =
    Number(
      result.rows[0]?.eligible_calls ?? 0
    );

  const totalDurationSeconds =
    Number(
      result.rows[0]?.total_duration_seconds ?? 0
    );

  return {
    eligibleCalls,
    totalDurationSeconds,
    averageDurationSeconds:
      eligibleCalls === 0
        ? null
        : totalDurationSeconds /
          eligibleCalls,
  };
}


export async function getAgentUtilization(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<AgentUtilizationMetric[]> {
  const periodSeconds =
    Math.max(
      0,
      (
        period.to.getTime() -
        period.from.getTime()
      ) / 1000
    );

  if (periodSeconds === 0) {
    return [];
  }

  const result =
    await db.query<{
      agent_id: string;
      total_call_seconds: string;
    }>(
      `
        SELECT
          agent_id,
          COALESCE(
            SUM(
              EXTRACT(
                EPOCH FROM (
                  LEAST(
                    COALESCE(
                      ended_at,
                      $3
                    ),
                    $3
                  )
                  -
                  GREATEST(
                    started_at,
                    $2
                  )
                )
              )
            ),
            0
          )::double precision
            AS total_call_seconds
        FROM calls
        WHERE organization_id = $1
          AND started_at < $3
          AND (
            ended_at IS NULL
            OR ended_at > $2
          )
        GROUP BY agent_id
        ORDER BY agent_id
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  return result.rows.map(
    (row) => {
      const totalCallSeconds =
        Number(
          row.total_call_seconds
        );

      return {
        agentId:
          row.agent_id,
        totalCallSeconds,
        utilizationRatio:
          totalCallSeconds /
          periodSeconds,
      };
    }
  );
}


export async function getDeploymentHealthMetrics(
  organizationId: string
): Promise<DeploymentHealthMetric> {
  const result =
    await db.query<{
      total_deployments: string;
      healthy_deployments: string;
      degraded_deployments: string;
      unhealthy_deployments: string;
      unknown_deployments: string;
    }>(
      `
        SELECT
          COUNT(*)::bigint
            AS total_deployments,

          COUNT(*) FILTER (
            WHERE health_status = 'healthy'
          )::bigint
            AS healthy_deployments,

          COUNT(*) FILTER (
            WHERE health_status = 'degraded'
          )::bigint
            AS degraded_deployments,

          COUNT(*) FILTER (
            WHERE health_status = 'unhealthy'
          )::bigint
            AS unhealthy_deployments,

          COUNT(*) FILTER (
            WHERE health_status = 'unknown'
          )::bigint
            AS unknown_deployments

        FROM agent_deployments

        WHERE organization_id = $1
      `,
      [
        organizationId,
      ]
    );

  const row =
    result.rows[0];

  return {
    totalDeployments:
      Number(
        row?.total_deployments ?? 0
      ),

    healthyDeployments:
      Number(
        row?.healthy_deployments ?? 0
      ),

    degradedDeployments:
      Number(
        row?.degraded_deployments ?? 0
      ),

    unhealthyDeployments:
      Number(
        row?.unhealthy_deployments ?? 0
      ),

    unknownDeployments:
      Number(
        row?.unknown_deployments ?? 0
      ),
  };
}


export async function getOutcomeAggregation(
  organizationId: string,
  period: AnalyticsPeriod
): Promise<OutcomeAggregationMetric[]> {
  const result =
    await db.query<{
      outcome_key: string;
      outcome_category:
        | "generic"
        | "business";
      total_calls: string;
    }>(
      `
        SELECT
          od.key AS outcome_key,
          od.category AS outcome_category,
          COUNT(*)::bigint AS total_calls
        FROM call_outcomes co
        INNER JOIN calls c
          ON c.id = co.call_id
         AND c.organization_id =
             co.organization_id
        INNER JOIN outcome_definitions od
          ON od.id =
             co.outcome_definition_id
        WHERE co.organization_id = $1
          AND c.started_at >= $2
          AND c.started_at < $3
        GROUP BY
          od.key,
          od.category
        ORDER BY
          total_calls DESC,
          od.key ASC
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  return result.rows.map(
    (row) => ({
      outcomeKey:
        row.outcome_key,
      outcomeCategory:
        row.outcome_category,
      totalCalls:
        Number(row.total_calls),
    })
  );
}


export async function getLanguageDimensions(
  organizationId: string,
  query: AnalyticsDimensionQuery
): Promise<CallDimensionMetric[]> {
  const result =
    await db.query<{
      dimension: string;
      total_calls: string;
    }>(
      `
        SELECT
          COALESCE(
            ar.voice_profile ->> 'language',
            'unknown'
          ) AS dimension,
          COUNT(*)::bigint AS total_calls
        FROM calls c
        INNER JOIN agent_revisions ar
          ON ar.id = c.revision_id
         AND ar.organization_id =
             c.organization_id
        WHERE c.organization_id = $1
          AND c.started_at >= $2
          AND c.started_at < $3
          AND ($4::uuid IS NULL OR c.agent_id = $4)
          AND ($5::uuid IS NULL OR c.deployment_id = $5)
          AND ($6::text IS NULL OR c.provider = $6)
        GROUP BY
          COALESCE(
            ar.voice_profile ->> 'language',
            'unknown'
          )
        ORDER BY
          total_calls DESC,
          dimension ASC
      `,
      [
        organizationId,
        query.from,
        query.to,
        query.agentId ?? null,
        query.deploymentId ?? null,
        query.provider ?? null,
      ]
    );

  return result.rows.map(
    (row) => ({
      dimension:
        row.dimension,
      totalCalls:
        Number(row.total_calls),
    })
  );
}


export async function getVoiceDimensions(
  organizationId: string,
  query: AnalyticsDimensionQuery
): Promise<CallDimensionMetric[]> {
  const result =
    await db.query<{
      dimension: string;
      total_calls: string;
    }>(
      `
        SELECT
          COALESCE(
            ar.voice_profile ->> 'voice',
            'unknown'
          ) AS dimension,
          COUNT(*)::bigint AS total_calls
        FROM calls c
        INNER JOIN agent_revisions ar
          ON ar.id = c.revision_id
         AND ar.organization_id =
             c.organization_id
        WHERE c.organization_id = $1
          AND c.started_at >= $2
          AND c.started_at < $3
          AND ($4::uuid IS NULL OR c.agent_id = $4)
          AND ($5::uuid IS NULL OR c.deployment_id = $5)
          AND ($6::text IS NULL OR c.provider = $6)
          AND (
            $7::text IS NULL
            OR ar.voice_profile ->> 'language' = $7
          )
        GROUP BY
          COALESCE(
            ar.voice_profile ->> 'voice',
            'unknown'
          )
        ORDER BY
          total_calls DESC,
          dimension ASC
      `,
      [
        organizationId,
        query.from,
        query.to,
        query.agentId ?? null,
        query.deploymentId ?? null,
        query.provider ?? null,
        query.language ?? null,
      ]
    );

  return result.rows.map(
    (row) => ({
      dimension:
        row.dimension,
      totalCalls:
        Number(row.total_calls),
    })
  );
}


export async function getProviderDimensions(
  organizationId: string,
  query: AnalyticsDimensionQuery
): Promise<CallDimensionMetric[]> {
  const result =
    await db.query<{
      dimension: string;
      total_calls: string;
    }>(
      `
        SELECT
          c.provider AS dimension,
          COUNT(*)::bigint AS total_calls
        FROM calls c
        WHERE c.organization_id = $1
          AND c.started_at >= $2
          AND c.started_at < $3
          AND ($4::uuid IS NULL OR c.agent_id = $4)
          AND ($5::uuid IS NULL OR c.deployment_id = $5)
          AND ($6::text IS NULL OR c.provider = $6)
        GROUP BY
          c.provider
        ORDER BY
          total_calls DESC,
          dimension ASC
      `,
      [
        organizationId,
        query.from,
        query.to,
        query.agentId ?? null,
        query.deploymentId ?? null,
        query.provider ?? null,
      ]
    );

  return result.rows.map(
    (row) => ({
      dimension:
        row.dimension,
      totalCalls:
        Number(row.total_calls),
    })
  );
}


export async function getCallTimeSeries(
  organizationId: string,
  period: AnalyticsPeriod,
  bucket: "hour" | "day" = "day"
): Promise<TimeSeriesCallMetric[]> {
  const bucketExpression =
    bucket === "hour"
      ? "date_trunc('hour', started_at)"
      : "date_trunc('day', started_at)";

  const result =
    await db.query<{
      period_start: Date;
      total_calls: string;
      answered_calls: string;
      completed_calls: string;
      failed_calls: string;
    }>(
      `
        SELECT
          ${bucketExpression}
            AS period_start,

          COUNT(*)::bigint
            AS total_calls,

          COUNT(*) FILTER (
            WHERE answered_at IS NOT NULL
          )::bigint
            AS answered_calls,

          COUNT(*) FILTER (
            WHERE status = 'completed'
          )::bigint
            AS completed_calls,

          COUNT(*) FILTER (
            WHERE status = 'failed'
          )::bigint
            AS failed_calls

        FROM calls

        WHERE organization_id = $1
          AND started_at >= $2
          AND started_at < $3

        GROUP BY
          period_start

        ORDER BY
          period_start ASC
      `,
      [
        organizationId,
        period.from,
        period.to,
      ]
    );

  return result.rows.map(
    (row) => ({
      periodStart:
        row.period_start,
      totalCalls:
        Number(row.total_calls),
      answeredCalls:
        Number(row.answered_calls),
      completedCalls:
        Number(row.completed_calls),
      failedCalls:
        Number(row.failed_calls),
    })
  );
}


export async function getOrganizationAnalytics(
  organizationId: string,
  period: AnalyticsPeriod
) {
  const [
    callVolume,
    answerRate,
    completionRate,
    failureRate,
    averageCallDuration,
    agentUtilization,
    deploymentHealth,
    outcomes,
    languages,
    voices,
    providers,
    timeSeries,
  ] = await Promise.all([
    getCallVolume(
      organizationId,
      period
    ),
    getAnswerRate(
      organizationId,
      period
    ),
    getCompletionRate(
      organizationId,
      period
    ),
    getFailureRate(
      organizationId,
      period
    ),
    getAverageCallDuration(
      organizationId,
      period
    ),
    getAgentUtilization(
      organizationId,
      period
    ),
    getDeploymentHealthMetrics(
      organizationId
    ),
    getOutcomeAggregation(
      organizationId,
      period
    ),
    getLanguageDimensions(
      organizationId,
      period
    ),
    getVoiceDimensions(
      organizationId,
      period
    ),
    getProviderDimensions(
      organizationId,
      period
    ),
    getCallTimeSeries(
      organizationId,
      period,
      "day"
    ),
  ]);

  return {
    period,
    callVolume,
    answerRate,
    completionRate,
    failureRate,
    averageCallDuration,
    agentUtilization,
    deploymentHealth,
    outcomes,
    languages,
    voices,
    providers,
    timeSeries,
  };
}
