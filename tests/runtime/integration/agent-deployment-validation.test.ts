import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import { createAgentDeployment } from "../../../src/control-plane/agents/deployment-service";
import { validateAgentDeployment } from "../../../src/control-plane/agents/deployment-validation";

const validConfiguration = {
  business_name: "Validation Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

describe("Agent deployment validation", () => {
  it("accepts a valid deployment", async () => {
    const slug = `deployment-validation-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Deployment Validation Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Validation Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(agent, null);

      const deployment = await createAgentDeployment(
        revision,
        {
          environment: "production",
          provider: "gemini",
        }
      );

      const result = await validateAgentDeployment(
        organizationId,
        deployment.id
      );

      expect(result.ready).toBe(true);
      expect(result.issues).toEqual([]);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a deployment with an invalid revision configuration", async () => {
    const slug = `deployment-invalid-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Deployment Invalid Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Invalid Validation Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(agent, null);

      await db.query(
        `
        UPDATE agent_revisions
        SET configuration = $1
        WHERE id = $2
        `,
        [
          JSON.stringify({
            business_name: "",
            language: "roman_urdu",
            voice: "Kore",
          }),
          revision.id,
        ]
      );

      const deployment = await createAgentDeployment(
        {
          ...revision,
          configuration: {
            business_name: "",
            language: "roman_urdu",
            voice: "Kore",
          },
        },
        {
          environment: "production",
          provider: "gemini",
        }
      );

      const result = await validateAgentDeployment(
        organizationId,
        deployment.id
      );

      expect(result.ready).toBe(false);
      expect(
        result.issues.some(
          (issue) => issue.code === "INVALID_CONFIGURATION"
        )
      ).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects access through another organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Validation Owner Organization",
        `validation-owner-${timestamp}`,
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
        "Validation Other Organization",
        `validation-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId = ownerResult.rows[0].id;
    const otherOrganizationId = otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId: ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Protected Validation Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(agent, null);

      const deployment = await createAgentDeployment(
        revision,
        {
          environment: "staging",
          provider: "gemini",
        }
      );

      const result = await validateAgentDeployment(
        otherOrganizationId,
        deployment.id
      );

      expect(result.ready).toBe(false);
      expect(result.issues[0]?.code).toBe(
        "DEPLOYMENT_NOT_FOUND"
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
  it("rejects an unknown runtime provider", async () => {
    const slug = `deployment-provider-unknown-${Date.now()}`;

    const organizationResult = await db.query(
      `
        INSERT INTO organizations (name, slug, industry)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        "Deployment Unknown Provider Organization",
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
        name: "Unknown Provider Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(agent, null);

      const deployment = await createAgentDeployment(
        revision,
        {
          environment: "production",
          provider: "unknown-provider",
        }
      );

      const result = await validateAgentDeployment(
        organizationId,
        deployment.id
      );

      expect(result.ready).toBe(false);
      expect(
        result.issues.some(
          (issue) => issue.code === "PROVIDER_NOT_FOUND"
        )
      ).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an inactive runtime provider", async () => {
    const slug = `deployment-provider-inactive-${Date.now()}`;

    const organizationResult = await db.query(
      `
        INSERT INTO organizations (name, slug, industry)
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        "Deployment Inactive Provider Organization",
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
        name: "Inactive Provider Agent",
        configuration: validConfiguration,
      });

      const revision = await createAgentRevision(agent, null);

      const deployment = await createAgentDeployment(
        revision,
        {
          environment: "production",
          provider: "devetroon",
        }
      );

      const result = await validateAgentDeployment(
        organizationId,
        deployment.id
      );

      expect(result.ready).toBe(false);
      expect(
        result.issues.some(
          (issue) => issue.code === "PROVIDER_NOT_ACTIVE"
        )
      ).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});