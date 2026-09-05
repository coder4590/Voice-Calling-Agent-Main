import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import { createAgent } from "../../../src/control-plane/agents/service";
import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";
import {
  createVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";
import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

import {
  resolveRuntimeAgent,
} from "../../../src/runtime/deployments/runtime-resolver";

const configuration = {
  business_name: "Runtime Resolver Restaurant",
  business_description:
    "Runtime resolver test restaurant.",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createActiveDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Runtime Resolver Agent",
    configuration,
  });

  const voiceProfile =
    await createVoiceProfile({
      organizationId,
      name: "Runtime Resolver Voice",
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

  await deployAgent(
    organizationId,
    deployment.id
  );

  return deployment.id;
}

describe("Runtime resolver", () => {
  it("resolves an active deployment into a RuntimeAgent", async () => {
    const slug = `runtime-resolver-${Date.now()}`;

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
          "Runtime Resolver Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deploymentId =
        await createActiveDeployment(
          organizationId
        );

      const runtimeAgent =
        await resolveRuntimeAgent(
          organizationId,
          deploymentId
        );

      expect(runtimeAgent.id).toBe(
        deploymentId
      );

      expect(
        runtimeAgent.organizationId
      ).toBe(organizationId);

      expect(runtimeAgent.name).toBe(
        "Runtime Resolver Agent"
      );

      expect(
        runtimeAgent.businessName
      ).toBe(
        "Runtime Resolver Restaurant"
      );

      expect(
        runtimeAgent.voiceName
      ).toBe("Kore");

      expect(
        runtimeAgent.language
      ).toBe("roman_urdu");

      expect(
        runtimeAgent.status
      ).toBe("active");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a pending deployment", async () => {
    const slug = `runtime-resolver-pending-${Date.now()}`;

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
          "Runtime Resolver Pending Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion: 1,
        name: "Pending Runtime Agent",
        configuration,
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
            environment: "production",
            provider: "gemini",
          }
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

  it("rejects access through another organization", async () => {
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
          "Runtime Resolver Owner",
          `runtime-owner-${timestamp}`,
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
          "Runtime Resolver Other",
          `runtime-other-${timestamp}`,
          "voice-ai",
        ]
      );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const deploymentId =
        await createActiveDeployment(
          ownerOrganizationId
        );

      await expect(
        resolveRuntimeAgent(
          otherOrganizationId,
          deploymentId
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