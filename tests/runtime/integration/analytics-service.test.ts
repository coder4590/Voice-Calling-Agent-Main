import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  createAgent,
} from "../../../src/control-plane/agents/service";
import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  getCallVolume,
  getAnswerRate,
  getCompletionRate,
  getFailureRate,
  getAverageCallDuration,
  getAgentUtilization,
  getDeploymentHealthMetrics,
  getOutcomeAggregation,
  getLanguageDimensions,
  getVoiceDimensions,
  getProviderDimensions,
  getCallTimeSeries,
} from "../../../src/control-plane/analytics/service";

describe("Analytics correctness", () => {
  let organizationId: string;
  let foreignOrganizationId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organizations = await db.query(
      `
        INSERT INTO organizations (
          name,
          slug,
          industry
        )
        VALUES
          ($1, $2, $3),
          ($4, $5, $6)
        RETURNING id, slug
      `,
      [
        "Analytics Test Organization",
        `analytics-test-${Date.now()}`,
        "voice-ai",
        "Analytics Foreign Organization",
        `analytics-foreign-${Date.now()}`,
        "voice-ai",
      ]
    );

    organizationId =
      organizations.rows.find(
        (row) =>
          row.slug.startsWith("analytics-test-")
      ).id;

    foreignOrganizationId =
      organizations.rows.find(
        (row) =>
          row.slug.startsWith("analytics-foreign-")
      ).id;

    const agent =
      await createAgent({
        organizationId,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion:
          1,
        name:
          "Analytics Test Agent",
        configuration: {
          business_name:
            "Analytics Test",
          language:
            "roman_urdu",
          voice:
            "Kore",
        },
      });

    const revision =
      await createAgentRevision(
        agent,
        null
      );

    await createAgentDeployment(
      revision,
      {
        environment:
          "production",
        provider:
          "gemini",
      }
    );
  });

  afterAll(async () => {
    await db.query(
      `
        DELETE FROM organizations
        WHERE id = ANY($1::uuid[])
      `,
      [[
        organizationId,
        foreignOrganizationId,
      ]]
    );
  });

  it("returns correct call volume, rates, duration, and time series", async () => {
    await db.query(
      `
        INSERT INTO calls (
          organization_id,
          agent_id,
          revision_id,
          deployment_id,
          provider,
          direction,
          status,
          started_at,
          answered_at,
          ended_at,
          failure_code,
          failure_message
        )
        SELECT
          $1,
          a.id,
          r.id,
          d.id,
          'gemini',
          'inbound',
          values.status,
          values.started_at,
          values.answered_at,
          values.ended_at,
          values.failure_code,
          values.failure_message
        FROM (
          VALUES
            (
              'completed'::text,
              NOW() - INTERVAL '2 days',
              NOW() - INTERVAL '2 days' + INTERVAL '10 seconds',
              NOW() - INTERVAL '2 days' + INTERVAL '100 seconds',
              NULL,
              NULL
            ),
            (
              'completed'::text,
              NOW() - INTERVAL '1 day',
              NOW() - INTERVAL '1 day' + INTERVAL '5 seconds',
              NOW() - INTERVAL '1 day' + INTERVAL '65 seconds',
              NULL,
              NULL
            ),
            (
              'failed'::text,
              NOW() - INTERVAL '1 hour',
              NULL,
              NOW() - INTERVAL '1 hour' + INTERVAL '20 seconds',
              'runtime_error'::text,
              'Analytics fixture failure'
            )
        ) AS values(
          status,
          started_at,
          answered_at,
          ended_at,
          failure_code,
          failure_message
        )
        CROSS JOIN LATERAL (
          SELECT id
          FROM agents
          WHERE organization_id = $1
          LIMIT 1
        ) a
        CROSS JOIN LATERAL (
          SELECT id
          FROM agent_revisions
          WHERE organization_id = $1
          LIMIT 1
        ) r
        CROSS JOIN LATERAL (
          SELECT id
          FROM agent_deployments
          WHERE organization_id = $1
          LIMIT 1
        ) d
      `,
      [organizationId]
    );

    const from =
      new Date(
        Date.now() -
          3 * 24 * 60 * 60 * 1000
      );

    const to =
      new Date(
        Date.now() + 60 * 1000
      );

    const period = {
      from,
      to,
    };

    const volume =
      await getCallVolume(
        organizationId,
        period
      );

    expect(
      volume.totalCalls
    ).toBe(3);

    expect(
      volume.inboundCalls
    ).toBe(3);

    const answerRate =
      await getAnswerRate(
        organizationId,
        period
      );

    expect(
      answerRate.totalCalls
    ).toBe(3);

    expect(
      answerRate.answeredCalls
    ).toBe(2);

    expect(
      answerRate.answerRate
    ).toBeCloseTo(
      2 / 3,
      10
    );

    const completionRate =
      await getCompletionRate(
        organizationId,
        period
      );

    expect(
      completionRate.completedCalls
    ).toBe(2);

    expect(
      completionRate.completionRate
    ).toBeCloseTo(
      2 / 3,
      10
    );

    const failureRate =
      await getFailureRate(
        organizationId,
        period
      );

    expect(
      failureRate.failedCalls
    ).toBe(1);

    expect(
      failureRate.failureRate
    ).toBeCloseTo(
      1 / 3,
      10
    );

    const duration =
      await getAverageCallDuration(
        organizationId,
        period
      );

    expect(
      duration.eligibleCalls
    ).toBe(3);

    expect(
      duration.totalDurationSeconds
    ).toBeCloseTo(
      185,
      10
    );

    expect(
      duration.averageDurationSeconds
    ).toBeCloseTo(
      185 / 3,
      10
    );

    const series =
      await getCallTimeSeries(
        organizationId,
        period,
        "day"
      );

    expect(
      series.reduce(
        (sum, row) =>
          sum + row.totalCalls,
        0
      )
    ).toBe(3);
  });

  it("keeps analytics tenant-scoped", async () => {
    const period = {
      from:
        new Date(
          Date.now() -
            3 * 24 * 60 * 60 * 1000
        ),
      to:
        new Date(
          Date.now() +
            60 * 1000
        ),
    };

    const own =
      await getCallVolume(
        organizationId,
        period
      );

    const foreign =
      await getCallVolume(
        foreignOrganizationId,
        period
      );

    expect(
      own.totalCalls
    ).toBe(3);

    expect(
      foreign.totalCalls
    ).toBe(0);
  });

  it("returns deployment health counts correctly", async () => {
    const result =
      await getDeploymentHealthMetrics(
        organizationId
      );

    expect(
      result.totalDeployments
    ).toBeGreaterThanOrEqual(0);

    expect(
      result.healthyDeployments +
      result.degradedDeployments +
      result.unhealthyDeployments +
      result.unknownDeployments
    ).toBe(
      result.totalDeployments
    );
  });
});
