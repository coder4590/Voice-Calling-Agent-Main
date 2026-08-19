import {
  beforeAll,
  afterAll,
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
} from "../../../src/control-plane/calls/service";

import {
  createRecording,
  getRecording,
} from "../../../src/control-plane/recordings/service";

describe("Recording persistence", () => {
  let organizationId: string;
  let agentId: string;
  let revisionId: string;
  let deploymentId: string;
  let callId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organization =
      await db.query(`
        INSERT INTO organizations (
          name,
          slug,
          industry
        )
        VALUES (
          'Recording Test Organization',
          'recording-test-${Date.now()}',
          'voice-ai'
        )
        RETURNING id
      `);

    organizationId = organization.rows[0].id;

    const agent =
      await createAgent({
        organizationId,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion: 1,
        name:
          "Recording Test Agent",
        configuration: {
          business_name:
            "Recording Test",
          language:
            "roman_urdu",
          voice:
            "Kore",
        },
      });

    agentId = agent.id;

    const revision =
      await createAgentRevision(
        agent,
        null
      );

    revisionId = revision.id;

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

    callId = call.id;
  });

  afterAll(async () => {
    await db.query(
      `DELETE FROM organizations WHERE id = $1`,
      [organizationId]
    );
  });

  it("creates a pending recording", async () => {
    const result =
      await db.query(`
        INSERT INTO recordings (
          organization_id,
          call_id
        )
        VALUES ($1, $2)
        RETURNING *
      `, [
        organizationId,
        callId,
      ]);

    expect(result.rows[0].status).toBe(
      "pending"
    );
    expect(
      result.rows[0].organization_id
    ).toBe(organizationId);
    expect(
      result.rows[0].call_id
    ).toBe(callId);
  });

  it("enforces one recording per call", async () => {
    await expect(
      db.query(`
        INSERT INTO recordings (
          organization_id,
          call_id
        )
        VALUES ($1, $2)
      `, [
        organizationId,
        callId,
      ])
    ).rejects.toThrow();
  });
});

describe("Recording tenant isolation", () => {
  it("prevents cross-organization recording reads", async () => {
    const ownerResult = await db.query(`
      INSERT INTO organizations (
        name,
        slug,
        industry
      )
      VALUES (
        'Recording Owner',
        'recording-owner-${Date.now()}',
        'voice-ai'
      )
      RETURNING id
    `);

    const foreignResult = await db.query(`
      INSERT INTO organizations (
        name,
        slug,
        industry
      )
      VALUES (
        'Recording Foreign',
        'recording-foreign-${Date.now()}',
        'voice-ai'
      )
      RETURNING id
    `);

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const foreignOrganizationId =
      foreignResult.rows[0].id;

    try {
      const agent =
        await createAgent({
          organizationId:
            ownerOrganizationId,
          agentTypeKey:
            "restaurant_order",
          agentTypeVersion:
            1,
          name:
            "Recording Isolation Agent",
          configuration: {
            business_name:
              "Recording Isolation",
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

      const call =
        await createCall({
          organizationId:
            ownerOrganizationId,
          agentId:
            agent.id,
          revisionId:
            revision.id,
          deploymentId:
            deployment.id,
          provider:
            "gemini",
          direction:
            "inbound",
        });

      const recording =
        await createRecording(
          ownerOrganizationId,
          call.id
        );

      const foreignRead =
        await getRecording(
          foreignOrganizationId,
          recording.id
        );

      expect(
        foreignRead
      ).toBeNull();
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          ownerOrganizationId,
          foreignOrganizationId,
        ]
      );
    }
  });
});

describe("Recording retention", () => {
  it("preserves an explicit retention expiration", async () => {
    const organizationResult =
      await db.query(
        `
          INSERT INTO organizations (
            name,
            slug,
            industry
          )
          VALUES ($1, $2, $3)
          RETURNING id
        `,
        [
          "Recording Retention Organization",
          `recording-retention-${Date.now()}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent =
        await createAgent({
          organizationId:
            organizationId,
          agentTypeKey:
            "restaurant_order",
          agentTypeVersion:
            1,
          name:
            "Recording Retention Agent",
          configuration: {
            business_name:
              "Recording Retention Test",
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

      const call =
        await createCall({
          organizationId:
            organizationId,
          agentId:
            agent.id,
          revisionId:
            revision.id,
          deploymentId:
            deployment.id,
          provider:
            "gemini",
          direction:
            "inbound",
        });

      const expiresAt =
        new Date(
          "2027-08-19T00:00:00.000Z"
        );

      const result =
        await db.query(
          `
            INSERT INTO recordings (
              organization_id,
              call_id,
              retention_expires_at
            )
            VALUES ($1, $2, $3)
            RETURNING retention_expires_at
          `,
          [
            organizationId,
            call.id,
            expiresAt,
          ]
        );

      expect(
        result.rows[0]
          .retention_expires_at
      ).toEqual(expiresAt);
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id = $1
        `,
        [organizationId]
      );
    }
  });
});
