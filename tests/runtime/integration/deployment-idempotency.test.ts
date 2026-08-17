import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
  getAgentDeploymentByIdempotencyKey,
} from "../../../src/control-plane/agents/deployment-service";

const validConfiguration = {
  business_name: "Idempotency Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createRevision(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Idempotency Agent",
    configuration: validConfiguration,
  });

  return createAgentRevision(agent, null);
}

describe("Deployment idempotency", () => {
  it("returns the same deployment for the same idempotency key", async () => {
    const slug = `deployment-idempotency-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Idempotency Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const revision =
        await createRevision(
          organizationId
        );

      const first =
        await createAgentDeployment(
          revision,
          {
            environment: "production",
            provider: "gemini",
            idempotencyKey:
              "deploy-request-001",
          }
        );

      const second =
        await createAgentDeployment(
          revision,
          {
            environment: "production",
            provider: "gemini",
            idempotencyKey:
              "deploy-request-001",
          }
        );

      expect(second.id).toBe(first.id);
      expect(second.revisionId).toBe(
        first.revisionId
      );
      expect(second.idempotencyKey).toBe(
        "deploy-request-001"
      );

      const stored =
        await getAgentDeploymentByIdempotencyKey(
          organizationId,
          "deploy-request-001"
        );

      expect(stored?.id).toBe(first.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("creates separate deployments for different idempotency keys", async () => {
    const slug = `deployment-idempotency-different-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Different Keys Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const revision =
        await createRevision(
          organizationId
        );

      const first =
        await createAgentDeployment(
          revision,
          {
            environment: "production",
            provider: "gemini",
            idempotencyKey:
              "deploy-request-a",
          }
        );

      const second =
        await createAgentDeployment(
          revision,
          {
            environment: "production",
            provider: "gemini",
            idempotencyKey:
              "deploy-request-b",
          }
        );

      expect(second.id).not.toBe(first.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects reusing a key for a different deployment request", async () => {
    const slug = `deployment-idempotency-conflict-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Idempotency Conflict Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const revision =
        await createRevision(
          organizationId
        );

      await createAgentDeployment(
        revision,
        {
          environment: "production",
          provider: "gemini",
          idempotencyKey:
            "deploy-request-conflict",
        }
      );

      await expect(
        createAgentDeployment(
          revision,
          {
            environment: "staging",
            provider: "gemini",
            idempotencyKey:
              "deploy-request-conflict",
          }
        )
      ).rejects.toThrow(
        "Idempotency key already belongs to a different deployment request"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("supports concurrent creation with the same idempotency key", async () => {
    const slug = `deployment-idempotency-race-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Idempotency Race Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const revision =
        await createRevision(
          organizationId
        );

      const results =
        await Promise.all([
          createAgentDeployment(
            revision,
            {
              environment: "production",
              provider: "gemini",
              idempotencyKey:
                "deploy-request-race",
            }
          ),
          createAgentDeployment(
            revision,
            {
              environment: "production",
              provider: "gemini",
              idempotencyKey:
                "deploy-request-race",
            }
          ),
        ]);

      expect(results[0].id).toBe(
        results[1].id
      );

      const result =
        await db.query(
          `
          SELECT COUNT(*)::int AS count
          FROM agent_deployments
          WHERE organization_id = $1
            AND idempotency_key = $2
          `,
          [
            organizationId,
            "deploy-request-race",
          ]
        );

      expect(result.rows[0].count).toBe(1);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});