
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
  createCall,
  completeCall,
} from "../../../src/control-plane/calls/service";

import {
  recordUsageEvent,
  recordCallDurationUsage,
  recordRuntimeConsumption,
  listUsageEvents,
  reconcileCallDurationUsage,
} from "../../../src/control-plane/usage/service";

describe("Usage service", () => {
  let organizationId: string;
  let agentId: string;
  let revisionId: string;
  let deploymentId: string;
  let callId: string;

  const from =
    new Date("2026-01-01T00:00:00.000Z");

  const to =
    new Date("2027-01-01T00:00:00.000Z");

  beforeAll(async () => {
    await runPostgresMigrations();

    const organization =
      await db.query(
        `
          INSERT INTO organizations (
            name,
            slug,
            industry
          )
          VALUES (
            $1,
            $2,
            $3
          )
          RETURNING id
        `,
        [
          "Usage Integration Test",
          `usage-integration-${Date.now()}`,
          "voice-ai",
        ]
      );

    organizationId =
      organization.rows[0].id;

    const agent =
      await createAgent({
        organizationId,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion:
          1,
        name:
          "Usage Test Agent",
        configuration: {
          business_name:
            "Usage Test",
          language:
            "roman_urdu",
          voice:
            "Kore",
        },
      });

    agentId =
      agent.id;

    const revision =
      await createAgentRevision(
        agent,
        null
      );

    revisionId =
      revision.id;

    const deployment =
      await createAgentDeployment(
        revision,
        {
          environment:
            "production",
          provider:
            "gemini",
        }
      );

    deploymentId =
      deployment.id;

    const call =
      await createCall({
        organizationId,
        agentId,
        revisionId,
        deploymentId,
        provider:
          "gemini",
        direction:
          "inbound",
      });

    callId =
      call.id;
  });

  afterAll(async () => {
    if (organizationId) {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id = $1
        `,
        [organizationId]
      );
    }
  });

  it("rejects negative usage", async () => {
    await expect(
      recordUsageEvent({
        organizationId,
        metric:
          "call_duration",
        unit:
          "seconds",
        quantity:
          -1,
        source:
          "test",
      })
    ).rejects.toThrow(
      "Usage quantity must be a non-negative finite number"
    );
  });

  it("records provider runtime consumption with explicit measurement quality", async () => {
    const events =
      await recordRuntimeConsumption({
        organizationId,
        agentId,
        revisionId,
        deploymentId,
        callId,
        provider:
          "gemini",
        inputTokens:
          1200,
        outputTokens:
          450,
        totalTokens:
          1650,
        measurementQuality:
          "measured",
      });

    expect(events).toHaveLength(3);

    expect(
      events.map(
        (event) =>
          event.metric
      )
    ).toEqual([
      "input_tokens",
      "output_tokens",
      "total_tokens",
    ]);

    expect(
      events.map(
        (event) =>
          event.quantity
      )
    ).toEqual([
      1200,
      450,
      1650,
    ]);

    expect(
      events.every(
        (event) =>
          event.measurementQuality ===
          "measured"
      )
    ).toBe(true);
  });

  it("enforces idempotent usage recording", async () => {
    const first =
      await recordUsageEvent({
        organizationId,
        metric:
          "call_duration",
        unit:
          "seconds",
        quantity:
          90,
        source:
          "idempotency-test",
        idempotencyKey:
          "usage-test-call-duration-1",
      });

    const second =
      await recordUsageEvent({
        organizationId,
        metric:
          "call_duration",
        unit:
          "seconds",
        quantity:
          90,
        source:
          "idempotency-test",
        idempotencyKey:
          "usage-test-call-duration-1",
      });

    expect(second.id).toBe(
      first.id
    );
  });

  it("records canonical call duration and reconciles it", async () => {
    const callRow =
      await db.query(
        `
          SELECT started_at
          FROM calls
          WHERE id = $1
            AND organization_id = $2
          LIMIT 1
        `,
        [
          callId,
          organizationId,
        ]
      );

    const startedAt =
      new Date(
        callRow.rows[0].started_at
      );

    const endedAt =
      new Date(
        startedAt.getTime() +
        120 * 1000
      );

    const durationEvent =
      await recordCallDurationUsage({
        organizationId,
        agentId,
        revisionId,
        deploymentId,
        callId,
        provider:
          "gemini",
        startedAt,
        endedAt,
      });

    expect(
      durationEvent.metric
    ).toBe(
      "call_duration"
    );

    expect(
      durationEvent.quantity
    ).toBe(120);

    await completeCall(
      organizationId,
      callId,
      endedAt
    );

    const reconciliation =
      await reconcileCallDurationUsage(
        organizationId,
        from,
        to
      );

    expect(
      reconciliation.checkedCalls
    ).toBeGreaterThanOrEqual(1);

    expect(
      reconciliation.mismatchedCalls,
      JSON.stringify(
        reconciliation.mismatches,
        null,
        2
      )
    ).toBe(0);
  });

  it("returns historical usage only for the requested organization", async () => {
    const rows =
      await listUsageEvents(
        organizationId,
        {
          from,
          to,
        }
      );

    expect(
      rows.length
    ).toBeGreaterThan(0);

    expect(
      rows.every(
        (row) =>
          row.organizationId ===
          organizationId
      )
    ).toBe(true);
  });
});
