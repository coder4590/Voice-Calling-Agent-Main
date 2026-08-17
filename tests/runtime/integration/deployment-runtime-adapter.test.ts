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
  createAgentDeployment,
  getAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

import {
  resolveRuntimeDeployment,
} from "../../../src/runtime/deployments/resolver";

import {
  buildRuntimeContract,
} from "../../../src/runtime/contracts/builder";

import {
  validateRuntimeAdmission,
} from "../../../src/runtime/admission/guard";

import {
  deploymentToRuntimeAgent,
} from "../../../src/runtime/agents/deployment-adapter";

const configuration = {
  business_name: "Adapter Restaurant",
  business_description:
    "A restaurant used for runtime adapter testing.",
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
    name: "Adapter Agent",
    configuration,
  });

  const revision =
    await createAgentRevision(
      agent,
      null
    );

  const createdDeployment =
    await createAgentDeployment(
      revision,
      {
        environment: "production",
        provider: "gemini",
      }
    );

  await deployAgent(
    organizationId,
    createdDeployment.id
  );

  const deployment =
    await getAgentDeployment(
      organizationId,
      createdDeployment.id
    );

  if (!deployment) {
    throw new Error(
      `Deployment disappeared after deployment: ${createdDeployment.id}`
    );
  }

  return {
    agent,
    revision,
    deployment,
  };
}

describe("Deployment runtime adapter", () => {
  it("converts an immutable active deployment into the legacy RuntimeAgent shape", async () => {
    const slug = `runtime-adapter-${Date.now()}`;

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
          "Runtime Adapter Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        revision,
        deployment,
      } = await createActiveDeployment(
        organizationId
      );

      const resolved =
        await resolveRuntimeDeployment(
          organizationId,
          deployment.id
        );

      const contract =
        buildRuntimeContract({
          ...resolved,
          provider: resolved.provider,
        });

      const admission =
        validateRuntimeAdmission(
          contract
        );

      expect(admission.admitted).toBe(true);

      const runtimeAgent =
        deploymentToRuntimeAgent(
          deployment,
          contract
        );

      expect(runtimeAgent.id).toBe(
        deployment.id
      );

      expect(
        runtimeAgent.organizationId
      ).toBe(organizationId);

      expect(runtimeAgent.name).toBe(
        "Adapter Agent"
      );

      expect(
        runtimeAgent.businessName
      ).toBe("Adapter Restaurant");

      expect(
        runtimeAgent.businessDescription
      ).toBe(
        "A restaurant used for runtime adapter testing."
      );

      expect(
        runtimeAgent.language
      ).toBe("roman_urdu");

      expect(
        runtimeAgent.voiceName
      ).toBe("Kore");

      expect(
        runtimeAgent.status
      ).toBe("active");

      expect(
        runtimeAgent.capabilities
      ).toEqual(
        deployment.capabilities
      );

      expect(
        deployment.revisionId
      ).toBe(revision.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a mismatched deployment identity", async () => {
    const slug = `runtime-adapter-mismatch-${Date.now()}`;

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
          "Runtime Adapter Mismatch Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        deployment,
      } = await createActiveDeployment(
        organizationId
      );

      const resolved =
        await resolveRuntimeDeployment(
          organizationId,
          deployment.id
        );

      const contract =
        buildRuntimeContract({
          ...resolved,
          deploymentId:
            "00000000-0000-0000-0000-000000000001",
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract identity mismatch: deployment"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not use the mutable Agent record for runtime identity", async () => {
    const slug = `runtime-adapter-immutable-${Date.now()}`;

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
          "Runtime Adapter Immutable Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        agent,
        deployment,
      } = await createActiveDeployment(
        organizationId
      );

      await db.query(
        `
        UPDATE agents
        SET name = $1
        WHERE id = $2
          AND organization_id = $3
        `,
        [
          "MUTATED CURRENT AGENT NAME",
          agent.id,
          organizationId,
        ]
      );

      const resolved =
        await resolveRuntimeDeployment(
          organizationId,
          deployment.id
        );

      const contract =
        buildRuntimeContract({
          ...resolved,
          provider: resolved.provider,
        });

      const runtimeAgent =
        deploymentToRuntimeAgent(
          deployment,
          contract
        );

      expect(runtimeAgent.name).toBe(
        "Adapter Agent"
      );

      expect(runtimeAgent.name).not.toBe(
        "MUTATED CURRENT AGENT NAME"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});