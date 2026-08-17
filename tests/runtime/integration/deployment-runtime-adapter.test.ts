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
  business_tagline:
    "Freshly prepared for every customer.",
  business_alias: "Adapter Kitchen",
  behavior_tone: "warm",
  behavior_response_length: "concise",
  behavior_confirmation_style: "standard",
  greeting_text:
    "Assalam-o-Alaikum, Adapter Restaurant mein khush-amdeed!",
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

  const voiceProfile =
    await createVoiceProfile({
      organizationId,
      name: "Adapter Test Voice",
      language: "ur",
      locale: "ur-PK",
      dialect: "pakistani",
      script: "latin",
      normalization: "roman_urdu",
      voice: "Kore",
      style: "warm",
      speed: 1,
    });

  const revision =
    await createAgentRevision(
      agent,
      null,
      voiceProfile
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

      expect(
        runtimeAgent.revisionId
      ).toBe(revision.id);

      expect(
        runtimeAgent.deploymentId
      ).toBe(deployment.id);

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
        runtimeAgent.businessTagline
      ).toBe(
        "Freshly prepared for every customer."
      );

      expect(
        runtimeAgent.businessAlias
      ).toBe("Adapter Kitchen");

      expect(
        runtimeAgent.behaviorTone
      ).toBe("warm");

      expect(
        runtimeAgent.behaviorResponseLength
      ).toBe("concise");

      expect(
        runtimeAgent.behaviorConfirmationStyle
      ).toBe("standard");

      expect(
        runtimeAgent.greetingText
      ).toBe(
        "Assalam-o-Alaikum, Adapter Restaurant mein khush-amdeed!"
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
        contract.capabilities
      );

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

  it("rejects an organization identity mismatch", async () => {
    const slug = `runtime-adapter-org-mismatch-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Organization Mismatch",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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
          organizationId:
            "00000000-0000-0000-0000-000000000001",
          provider: resolved.provider,
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract identity mismatch: organization"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an Agent identity mismatch", async () => {
    const slug = `runtime-adapter-agent-mismatch-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Agent Mismatch",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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
          agentId:
            "00000000-0000-0000-0000-000000000001",
          provider: resolved.provider,
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract identity mismatch: agent"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a revision identity mismatch", async () => {
    const slug = `runtime-adapter-revision-mismatch-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Revision Mismatch",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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
          revisionId:
            "00000000-0000-0000-0000-000000000001",
          provider: resolved.provider,
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract identity mismatch: revision"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an Agent Type identity mismatch", async () => {
    const slug = `runtime-adapter-type-mismatch-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Type Mismatch",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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
          agentTypeVersion: 999,
          provider: resolved.provider,
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract agent type mismatch"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a deployment/runtime contract capability mismatch", async () => {
    const slug = `runtime-adapter-capability-mismatch-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Capability Mismatch",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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
          capabilities: ["menu.read"],
          provider: resolved.provider,
        });

      expect(() =>
        deploymentToRuntimeAgent(
          deployment,
          contract
        )
      ).toThrow(
        "Deployment/runtime contract capability mismatch"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("isolates RuntimeAgent capabilities from the runtime contract snapshot", async () => {
    const slug = `runtime-adapter-contract-isolation-${Date.now()}`;

    const organizationResult = await db.query(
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
        "Runtime Adapter Contract Isolation",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createActiveDeployment(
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

      const runtimeAgent =
        deploymentToRuntimeAgent(
          deployment,
          contract
        );

      runtimeAgent.capabilities.push(
        "menu.read"
      );

      expect(contract.capabilities).toEqual(
        deployment.capabilities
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