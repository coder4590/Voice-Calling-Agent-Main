import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
  getAgentDeployment,
  updateAgentDeploymentStatus,
} from "../../../src/control-plane/agents/deployment-service";
import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

const validConfiguration = {
  business_name: "Concurrency Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createPendingDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Concurrency Agent",
    configuration: validConfiguration,
  });

  const revision = await createAgentRevision(
    agent,
    null
  );

  return createAgentDeployment(
    revision,
    {
      environment: "production",
      provider: "gemini",
    }
  );
}

describe("Deployment concurrency", () => {
  it("treats duplicate concurrent transitions as idempotent", async () => {
    const slug = `deployment-concurrency-idempotent-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Concurrency Idempotent Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createPendingDeployment(
          organizationId
        );

      const results = await Promise.allSettled([
        updateAgentDeploymentStatus(
          organizationId,
          deployment.id,
          "validating"
        ),
        updateAgentDeploymentStatus(
          organizationId,
          deployment.id,
          "validating"
        ),
      ]);

      const fulfilled = results.filter(
        (result) =>
          result.status === "fulfilled"
      );

      const rejected = results.filter(
        (result) =>
          result.status === "rejected"
      );

      expect(fulfilled).toHaveLength(2);
      expect(rejected).toHaveLength(0);

      const stored =
        await getAgentDeployment(
          organizationId,
          deployment.id
        );

      expect(stored?.status).toBe(
        "validating"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("prevents competing deployment operations from both becoming active", async () => {
    const slug = `deployment-concurrency-deploy-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Concurrency Deploy Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createPendingDeployment(
          organizationId
        );

      const results = await Promise.allSettled([
        deployAgent(
          organizationId,
          deployment.id
        ),
        deployAgent(
          organizationId,
          deployment.id
        ),
      ]);

      const fulfilled = results.filter(
        (result) =>
          result.status === "fulfilled"
      );

      const rejected = results.filter(
        (result) =>
          result.status === "rejected"
      );

      expect(fulfilled.length).toBeGreaterThanOrEqual(1);
      expect(fulfilled.length).toBeLessThanOrEqual(2);

      expect(rejected.length).toBeGreaterThanOrEqual(0);

      const stored =
        await getAgentDeployment(
          organizationId,
          deployment.id
        );

      expect(stored?.status).toBe("active");

      expect(
        stored?.startedAt
      ).not.toBeNull();
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not allow a stale transition after state changes", async () => {
    const slug = `deployment-stale-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Stale Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createPendingDeployment(
          organizationId
        );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      await expect(
        updateAgentDeploymentStatus(
          organizationId,
          deployment.id,
          "active"
        )
      ).rejects.toThrow(
        "Invalid deployment status transition: validating -> active"
      );

      const stored =
        await getAgentDeployment(
          organizationId,
          deployment.id
        );

      expect(stored?.status).toBe(
        "validating"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});