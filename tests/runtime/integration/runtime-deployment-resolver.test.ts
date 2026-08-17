import { beforeAll, describe, expect, it } from "vitest";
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
  updateAgentDeploymentStatus,
} from "../../../src/control-plane/agents/deployment-service";
import { resolveRuntimeDeployment } from "../../../src/runtime/deployments/resolver";

const validConfiguration = {
  business_name: "Resolver Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createTestDeployment(
  organizationId: string,
  provider = "gemini"
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Resolver Agent",
    configuration: validConfiguration,
  });

  const voiceProfile =
    await createVoiceProfile({
      organizationId,
      name: "Resolver Test Voice",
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

  const deployment = await createAgentDeployment(revision, {
    environment: "production",
    provider,
  });

  return {
    agent,
    revision,
    deployment,
  };
}

describe("Runtime deployment resolver", () => {
  it("resolves an active deployment", async () => {
    const slug = `resolver-active-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Resolver Active Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { revision, deployment } =
        await createTestDeployment(organizationId);

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "deploying"
      );

      const active = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "active"
      );

      expect(active?.status).toBe("active");

      const context = await resolveRuntimeDeployment(
        organizationId,
        deployment.id
      );

      expect(context.deploymentId).toBe(deployment.id);
      expect(context.organizationId).toBe(
        organizationId
      );
      expect(context.agentId).toBe(deployment.agentId);
              expect(
          context.languageProfile
        ).toEqual({
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
        });
      expect(context.revisionId).toBe(revision.id);
      expect(context.provider).toBe("gemini");
      expect(context.runtimeProfile).toBe(
        "voice_ordering_v1"
      );
      expect(context.environment).toBe("production");

      expect(context.configuration).toEqual(
        revision.configuration
      );

      expect(context.capabilities).toEqual(
        revision.capabilities
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a pending deployment", async () => {
    const slug = `resolver-pending-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Resolver Pending Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createTestDeployment(organizationId);

      await expect(
        resolveRuntimeDeployment(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        `Deployment is not active: ${deployment.id}`
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a stopped deployment", async () => {
    const slug = `resolver-stopped-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Resolver Stopped Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createTestDeployment(organizationId);

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "deploying"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "active"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "stopping"
      );

      const stopped = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "stopped"
      );

      expect(stopped?.status).toBe("stopped");

      await expect(
        resolveRuntimeDeployment(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        `Deployment is not active: ${deployment.id}`
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an invalid deployment through validation", async () => {
    const slug = `resolver-invalid-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Resolver Invalid Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createTestDeployment(
          organizationId,
          "unknown-provider"
        );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "deploying"
      );

      // Intentionally create an invalid active deployment
      // so the resolver reaches its validation gate.
      await db.query(
        `
        UPDATE agent_deployments
        SET status = 'active'
        WHERE id = $1
        `,
        [deployment.id]
      );

      await expect(
        resolveRuntimeDeployment(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        "Deployment is not runtime-ready"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a deployment accessed through another organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Resolver Owner Organization",
        `resolver-owner-${timestamp}`,
        "voice-ai",
      ]
    );

    const otherResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Resolver Other Organization",
        `resolver-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const { deployment } =
        await createTestDeployment(
          ownerOrganizationId
        );

      await expect(
        resolveRuntimeDeployment(
          otherOrganizationId,
          deployment.id
        )
      ).rejects.toThrow(
        `Deployment not found: ${deployment.id}`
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

  it("preserves the immutable revision snapshot", async () => {
    const slug = `resolver-snapshot-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Resolver Snapshot Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const { agent, revision, deployment } =
        await createTestDeployment(organizationId);

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "deploying"
      );

      await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "active"
      );

      await db.query(
        `
        UPDATE agents
        SET configuration = $1
        WHERE id = $2
        `,
        [
          JSON.stringify({
            business_name: "Changed Current Agent",
            language: "roman_urdu",
            voice: "Kore",
          }),
          agent.id,
        ]
      );

      const context = await resolveRuntimeDeployment(
        organizationId,
        deployment.id
      );

      expect(context.configuration).toEqual(
        revision.configuration
      );

      expect(
        context.configuration.business_name
      ).toBe("Resolver Restaurant");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});