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
import { createAgentDeployment } from "../../../src/control-plane/agents/deployment-service";
import { deployAgent } from "../../../src/control-plane/agents/deployment-orchestrator";
import { resolveRuntimeAgent } from "../../../src/runtime/deployments/runtime-resolver";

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

  const revision = await createAgentRevision(
    agent,
    null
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