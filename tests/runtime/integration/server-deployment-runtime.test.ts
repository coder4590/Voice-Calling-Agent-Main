import {
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";
import { createAgentDeployment } from "../../../src/control-plane/agents/deployment-service";
import { deployAgent } from "../../../src/control-plane/agents/deployment-orchestrator";
import { resolveRuntimeAgent } from "../../../src/runtime/deployments/runtime-resolver";
import { createTestExecution } from "../../../src/control-plane/agents/test-execution-service";
import { resolveTestRuntimeAgent } from "../../../src/runtime/deployments/test-runtime-resolver";

// We only verify the deployment-selection boundary here.
// We do not start the full Gemini/WebSocket server.

const configuration = {
  business_name: "Server Runtime Test Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createDeployment(
  organizationId: string,
  active: boolean
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Server Runtime Test Agent",
    configuration,
  });

  const voiceProfile =
    await createVoiceProfile({
      organizationId,
      name: "Server Runtime Voice",
      language: "ur",
      locale: "ur-PK",
      dialect: "pakistani",
      script: "latin",
      normalization: "none",
      voice: "Kore",
      speed: 1,
    });

  const revision =
    await createAgentRevision(
      agent,
      null,
      voiceProfile,
    );

  const deployment =
    await createAgentDeployment(
      revision,
      {
        environment: "production",
        provider: "gemini",
      }
    );

  if (active) {
    await deployAgent(
      organizationId,
      deployment.id
    );
  }

  return deployment;
}

describe("Server deployment runtime boundary", () => {
  it("resolves a valid active deployment", async () => {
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
          "Server Runtime Organization",
          `server-runtime-${Date.now()}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          organizationId,
          true
        );

      const runtimeAgent =
        await resolveRuntimeAgent(
          organizationId,
          deployment.id
        );

      expect(
        runtimeAgent.id
      ).toBe(deployment.id);

      expect(
        runtimeAgent.status
      ).toBe("active");

      expect(
        runtimeAgent.name
      ).toBe("Server Runtime Test Agent");

      expect(
        runtimeAgent.businessName
      ).toBe(
        "Server Runtime Test Restaurant"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a pending deployment before runtime execution", async () => {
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
          "Server Runtime Pending Organization",
          `server-runtime-pending-${Date.now()}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          organizationId,
          false
        );

      await expect(
        resolveRuntimeAgent(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        "Deployment is not active"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("resolves a valid test execution without a production deployment", async () => {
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
          "Server Runtime Test Execution Organization",
          `server-runtime-test-execution-${Date.now()}`,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Server Test Execution Agent",
        configuration,
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      const execution =
        await createTestExecution(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      const runtimeAgent =
        await resolveTestRuntimeAgent(
          organizationId,
          execution.id
        );

      expect(
        runtimeAgent.id
      ).toBe(agent.id);

      expect(
        runtimeAgent.revisionId
      ).toBe(revision.id);

      expect(
        runtimeAgent.testExecutionId
      ).toBe(execution.id);

      expect(
        runtimeAgent.status
      ).toBe("active");

      expect(
        runtimeAgent.businessName
      ).toBe(
        "Server Runtime Test Restaurant"
      );

      expect(
        "deploymentId" in runtimeAgent
      ).toBe(false);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a test execution from another organization", async () => {
    const ownerResult =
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
          "Server Test Execution Owner",
          `server-test-execution-owner-${Date.now()}`,
          "voice-ai",
        ]
      );

    const otherResult =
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
          "Server Test Execution Other",
          `server-test-execution-other-${Date.now()}`,
          "voice-ai",
        ]
      );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId:
          ownerOrganizationId,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion: 1,
        name:
          "Cross Tenant Test Execution Agent",
        configuration,
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      const execution =
        await createTestExecution(
          ownerOrganizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      await expect(
        resolveTestRuntimeAgent(
          otherOrganizationId,
          execution.id
        )
      ).rejects.toThrow(
        "Test execution not found"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [ownerOrganizationId]
      );

      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [otherOrganizationId]
      );
    }
  });

  it("rejects a deployment from another organization", async () => {
    const timestamp = Date.now();

    const ownerResult =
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
          "Server Runtime Owner",
          `server-runtime-owner-${timestamp}`,
          "voice-ai",
        ]
      );

    const otherResult =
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
          "Server Runtime Other",
          `server-runtime-other-${timestamp}`,
          "voice-ai",
        ]
      );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          ownerOrganizationId,
          true
        );

      await expect(
        resolveRuntimeAgent(
          otherOrganizationId,
          deployment.id
        )
      ).rejects.toThrow(
        "Deployment not found"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [ownerOrganizationId]
      );

      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [otherOrganizationId]
      );
    }
  });
});