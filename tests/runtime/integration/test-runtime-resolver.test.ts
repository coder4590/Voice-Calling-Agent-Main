import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import { createTestExecution } from "../../../src/control-plane/agents/test-execution-service";

import {
  resolveTestRuntimeAgent,
} from "../../../src/runtime/deployments/test-runtime-resolver";

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createOrganization(
  slug: string
): Promise<string> {
  const result = await db.query(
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
      `Test Runtime Resolver ${slug}`,
      `test-runtime-resolver-${slug}-${Date.now()}`,
      "voice-ai",
    ]
  );

  return result.rows[0].id;
}

async function createExecution(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Test Resolver Agent",
    configuration: {
      business_name: "Test Resolver Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },
  });

  const revision = await createAgentRevision(
    agent,
    null
  );

  const execution = await createTestExecution(
    organizationId,
    agent.id,
    revision.id,
    "gemini"
  );

  return {
    agent,
    revision,
    execution,
  };
}

describe("Test runtime resolver", () => {
  it("resolves a pending test execution into a runtime agent", async () => {
    const organizationId =
      await createOrganization("success");

    try {
      const {
        agent,
        revision,
        execution,
      } = await createExecution(
        organizationId
      );

      const runtimeAgent =
        await resolveTestRuntimeAgent(
          organizationId,
          execution.id
        );

      expect(runtimeAgent.id).toBe(
        agent.id
      );

      expect(runtimeAgent.organizationId).toBe(
        organizationId
      );

      expect(runtimeAgent.revisionId).toBe(
        revision.id
      );

      expect(runtimeAgent.testExecutionId).toBe(
        execution.id
      );

      expect(runtimeAgent.businessName).toBe(
        "Test Resolver Restaurant"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a test execution from another organization", async () => {
    const ownerOrganizationId =
      await createOrganization("owner");

    const otherOrganizationId =
      await createOrganization("other");

    try {
      const { execution } =
        await createExecution(
          ownerOrganizationId
        );

      await expect(
        resolveTestRuntimeAgent(
          otherOrganizationId,
          execution.id
        )
      ).rejects.toThrow(
        `Test execution not found: ${execution.id}`
      );
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          ownerOrganizationId,
          otherOrganizationId,
        ]
      );
    }
  });

  it("rejects a completed test execution", async () => {
    const organizationId =
      await createOrganization("completed");

    try {
      const {
        execution,
      } = await createExecution(
        organizationId
      );

      await db.query(
        `
          UPDATE test_executions
          SET status = 'completed'
          WHERE id = $1
            AND organization_id = $2
        `,
        [
          execution.id,
          organizationId,
        ]
      );

      await expect(
        resolveTestRuntimeAgent(
          organizationId,
          execution.id
        )
      ).rejects.toThrow(
        "Test execution cannot be started from status: completed"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not create a production deployment identity", async () => {
    const organizationId =
      await createOrganization("identity");

    try {
      const { execution } =
        await createExecution(
          organizationId
        );

      const runtimeAgent =
        await resolveTestRuntimeAgent(
          organizationId,
          execution.id
        );

      expect(
        "deploymentId" in runtimeAgent
      ).toBe(false);

      expect(
        runtimeAgent.testExecutionId
      ).toBe(execution.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});
