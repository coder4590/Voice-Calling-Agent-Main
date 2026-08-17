import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
  getAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  deployAgent,
  undeployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

const validConfiguration = {
  business_name: "Orchestrator Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createDeployment(
  organizationId: string,
  provider = "gemini"
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Orchestrator Agent",
    configuration: validConfiguration,
  });

  const revision = await createAgentRevision(
    agent,
    null
  );

  const deployment = await createAgentDeployment(
    revision,
    {
      environment: "production",
      provider,
    }
  );

  return {
    agent,
    revision,
    deployment,
  };
}

describe("Deployment orchestrator", () => {
  it("deploys a valid pending deployment to active", async () => {
    const slug = `orchestrator-deploy-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Orchestrator Deploy Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployment(organizationId);

      expect(deployment.status).toBe("pending");

      const result = await deployAgent(
        organizationId,
        deployment.id
      );

      expect(result.status).toBe("active");
      expect(result.startedAt).not.toBeNull();
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("marks an invalid deployment as failed", async () => {
    const slug = `orchestrator-invalid-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Orchestrator Invalid Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployment(
          organizationId,
          "unknown-provider"
        );

      await expect(
        deployAgent(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        "Deployment validation failed:"
      );

      const stored =
        await getAgentDeployment(
          organizationId,
          deployment.id
        );

      expect(stored?.status).toBe("failed");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("can undeploy an active deployment", async () => {
    const slug = `orchestrator-undeploy-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Orchestrator Undeploy Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployment(organizationId);

      await deployAgent(
        organizationId,
        deployment.id
      );

      const stopped = await undeployAgent(
        organizationId,
        deployment.id
      );

      expect(stopped.status).toBe("stopped");
      expect(stopped.stoppedAt).not.toBeNull();
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects undeploying a non-active deployment", async () => {
    const slug = `orchestrator-reject-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Orchestrator Reject Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployment(organizationId);

      await expect(
        undeployAgent(
          organizationId,
          deployment.id
        )
      ).rejects.toThrow(
        "Deployment cannot be undeployed from status: pending"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("protects deployments across organizations", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Orchestrator Owner Organization",
        `orchestrator-owner-${timestamp}`,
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
        "Orchestrator Other Organization",
        `orchestrator-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployment(
          ownerOrganizationId
        );

      await expect(
        deployAgent(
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
});