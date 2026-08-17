import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  createAgent,
  updateAgent,
} from "../../../src/control-plane/agents/service";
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
  rollbackAgentDeployment,
} from "../../../src/control-plane/agents/rollback-service";

const baseConfiguration = {
  business_name: "Rollback Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createRevisionedDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Rollback Agent",
    configuration: baseConfiguration,
  });

  const revisionOne = await createAgentRevision(
    agent,
    null
  );

  const deploymentOne =
    await createAgentDeployment(
      revisionOne,
      {
        environment: "production",
        provider: "gemini",
      }
    );

  await deployAgent(
    organizationId,
    deploymentOne.id
  );

  const updatedAgent = await updateAgent(
    organizationId,
    agent.id,
    {
      configuration: {
        business_name: "Rollback Restaurant v2",
        language: "roman_urdu",
        voice: "Kore",
      },
    }
  );

  if (!updatedAgent) {
    throw new Error(
      `Failed to update agent: ${agent.id}`
    );
  }

  const revisionTwo = await createAgentRevision(
    updatedAgent,
    null
  );

  const deploymentTwo =
    await createAgentDeployment(
      revisionTwo,
      {
        environment: "production",
        provider: "gemini",
      }
    );

  await deployAgent(
    organizationId,
    deploymentTwo.id
  );

  return {
    agent,
    revisionOne,
    revisionTwo,
    deploymentOne,
    deploymentTwo,
  };
}

describe("Agent deployment rollback", () => {
  it("creates a new active deployment from an older revision", async () => {
    const slug = `rollback-success-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Rollback Success Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        revisionOne,
        revisionTwo,
        deploymentTwo,
      } = await createRevisionedDeployment(
        organizationId
      );

      expect(revisionOne.revisionNumber).toBe(1);
      expect(revisionTwo.revisionNumber).toBe(2);

      const rollbackDeployment =
        await rollbackAgentDeployment(
          organizationId,
          deploymentTwo.id,
          revisionOne.id
        );

      expect(rollbackDeployment.status).toBe(
        "active"
      );

      expect(
        rollbackDeployment.revisionId
      ).toBe(revisionOne.id);

      expect(
        rollbackDeployment.configuration.business_name
      ).toBe("Rollback Restaurant");

      expect(
        rollbackDeployment.metadata
          .rollbackFromDeploymentId
      ).toBe(deploymentTwo.id);

      expect(
        rollbackDeployment.metadata
          .rollbackFromRevisionId
      ).toBe(revisionTwo.id);

      expect(
        rollbackDeployment.metadata
          .rollbackTargetRevisionId
      ).toBe(revisionOne.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not mutate the original deployment", async () => {
    const slug = `rollback-immutable-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Rollback Immutable Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        revisionOne,
        revisionTwo,
        deploymentTwo,
      } = await createRevisionedDeployment(
        organizationId
      );

      const original = await getAgentDeployment(
        organizationId,
        deploymentTwo.id
      );

      expect(original?.revisionId).toBe(
        revisionTwo.id
      );

      const rollbackDeployment =
        await rollbackAgentDeployment(
          organizationId,
          deploymentTwo.id,
          revisionOne.id
        );

      const originalAfterRollback =
        await getAgentDeployment(
          organizationId,
          deploymentTwo.id
        );

      expect(
        originalAfterRollback?.revisionId
      ).toBe(revisionTwo.id);

      expect(
        originalAfterRollback?.status
      ).toBe("active");

      expect(
        rollbackDeployment.id
      ).not.toBe(deploymentTwo.id);

      expect(
        rollbackDeployment.revisionId
      ).toBe(revisionOne.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a nonexistent rollback revision", async () => {
    const slug = `rollback-missing-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Rollback Missing Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        deploymentTwo,
      } = await createRevisionedDeployment(
        organizationId
      );

      await expect(
        rollbackAgentDeployment(
          organizationId,
          deploymentTwo.id,
          "00000000-0000-0000-0000-000000000000"
        )
      ).rejects.toThrow(
        "Rollback revision not found"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects rolling back to the same revision", async () => {
    const slug = `rollback-same-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Rollback Same Revision Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        revisionTwo,
        deploymentTwo,
      } = await createRevisionedDeployment(
        organizationId
      );

      await expect(
        rollbackAgentDeployment(
          organizationId,
          deploymentTwo.id,
          revisionTwo.id
        )
      ).rejects.toThrow(
        "Rollback target is already the current deployment revision"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("protects rollback across organizations", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Rollback Owner Organization",
        `rollback-owner-${timestamp}`,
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
        "Rollback Other Organization",
        `rollback-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const {
        revisionOne,
        deploymentTwo,
      } = await createRevisionedDeployment(
        ownerOrganizationId
      );

      await expect(
        rollbackAgentDeployment(
          otherOrganizationId,
          deploymentTwo.id,
          revisionOne.id
        )
      ).rejects.toThrow(
        `Deployment not found: ${deploymentTwo.id}`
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