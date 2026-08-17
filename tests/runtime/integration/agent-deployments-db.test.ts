import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent, updateAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
  getAgentDeployment,
  listAgentDeployments,
  updateAgentDeploymentStatus,
} from "../../../src/control-plane/agents/deployment-service";

const validConfiguration = {
  business_name: "Deployment Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

describe("Agent deployments database", () => {
  it("creates an immutable deployment snapshot from a revision", async () => {
    const slug = `agent-deployment-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Agent Deployment Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Deployment Agent",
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
          provider: "gemini",
        }
      );

      expect(deployment.organizationId).toBe(
        organizationId
      );
      expect(deployment.agentId).toBe(agent.id);
      expect(deployment.revisionId).toBe(revision.id);
      expect(deployment.environment).toBe(
        "production"
      );
      expect(deployment.provider).toBe("gemini");
      expect(deployment.runtimeProfile).toBe(
        "voice_ordering_v1"
      );
      expect(deployment.status).toBe("pending");

      expect(deployment.configuration).toEqual(
        validConfiguration
      );
      expect(deployment.capabilities).toEqual(
        revision.capabilities
      );

      const updatedAgent = await updateAgent(
        organizationId,
        agent.id,
        {
          configuration: {
            business_name: "Changed After Deployment",
            language: "roman_urdu",
            voice: "Kore",
          },
        }
      );

      expect(
        updatedAgent?.configuration.business_name
      ).toBe("Changed After Deployment");

      const storedDeployment =
        await getAgentDeployment(
          organizationId,
          deployment.id
        );

      expect(
        storedDeployment?.configuration.business_name
      ).toBe("Deployment Restaurant");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("isolates deployments by organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Owner Organization",
        `deployment-owner-${timestamp}`,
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
        "Deployment Other Organization",
        `deployment-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId: ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Protected Deployment Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(
        agent,
        null
      );

      const deployment =
        await createAgentDeployment(
          revision,
          {
            environment: "staging",
            provider: "gemini",
          }
        );

      const forbidden =
        await getAgentDeployment(
          otherOrganizationId,
          deployment.id
        );

      expect(forbidden).toBeNull();

      const ownerDeployments =
        await listAgentDeployments(
          ownerOrganizationId,
          agent.id
        );

      expect(ownerDeployments).toHaveLength(1);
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
    it("enforces deployment lifecycle transitions", async () => {
    const slug = `agent-deployment-lifecycle-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Deployment Lifecycle Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Deployment Lifecycle Agent",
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
          provider: "gemini",
        }
      );

      expect(deployment.status).toBe("pending");

      const validating = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "validating"
      );

      expect(validating?.status).toBe("validating");

      const deploying = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "deploying"
      );

      expect(deploying?.status).toBe("deploying");

      const active = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "active"
      );

      expect(active?.status).toBe("active");
      expect(active?.startedAt).not.toBeNull();

      const stopping = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "stopping"
      );

      expect(stopping?.status).toBe("stopping");

      const stopped = await updateAgentDeploymentStatus(
        organizationId,
        deployment.id,
        "stopped"
      );

      expect(stopped?.status).toBe("stopped");
      expect(stopped?.stoppedAt).not.toBeNull();

      const rolledBack =
        await updateAgentDeploymentStatus(
          organizationId,
          deployment.id,
          "rolled_back"
        );

      expect(rolledBack?.status).toBe("rolled_back");

      await expect(
        updateAgentDeploymentStatus(
          organizationId,
          deployment.id,
          "active"
        )
      ).rejects.toThrow(
        "Invalid deployment status transition: rolled_back -> active"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
  
}); 