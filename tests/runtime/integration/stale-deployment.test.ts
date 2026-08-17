import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";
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
} from "../../../src/control-plane/agents/deployment-service";
import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";
import {
  getDeploymentStaleness,
} from "../../../src/control-plane/agents/stale-deployment-service";

const initialConfiguration = {
  business_name: "Stale Detection Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createDeployedRevision(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Stale Detection Agent",
    configuration: initialConfiguration,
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

  await deployAgent(
    organizationId,
    deployment.id
  );

  return {
    agent,
    revision,
    deployment,
  };
}

describe("Stale deployment detection", () => {
  it("reports an active deployment as current when it uses the latest revision", async () => {
    const slug = `stale-current-${Date.now()}`;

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
          "Stale Current Organization",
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
      } = await createDeployedRevision(
        organizationId
      );

      const result =
        await getDeploymentStaleness(
          organizationId,
          deployment.id
        );

      expect(result).not.toBeNull();

      expect(
        result?.deploymentRevisionId
      ).toBe(revision.id);

      expect(
        result?.deploymentRevisionNumber
      ).toBe(revision.revisionNumber);

      expect(
        result?.latestRevisionId
      ).toBe(revision.id);

      expect(
        result?.latestRevisionNumber
      ).toBe(revision.revisionNumber);

      expect(result?.isStale).toBe(false);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("detects an active deployment as stale after a newer revision is created", async () => {
    const slug = `stale-detected-${Date.now()}`;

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
          "Stale Detected Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const {
        agent,
        revision,
        deployment,
      } = await createDeployedRevision(
        organizationId
      );

      const updatedAgent =
        await updateAgent(
          organizationId,
          agent.id,
          {
            configuration: {
              business_name:
                "Stale Detection Restaurant v2",
              language: "roman_urdu",
              voice: "Kore",
            },
          }
        );

      expect(updatedAgent).not.toBeNull();

      const newerRevision =
        await createAgentRevision(
          updatedAgent!,
          null
        );

      expect(
        newerRevision.revisionNumber
      ).toBe(
        revision.revisionNumber + 1
      );

      const result =
        await getDeploymentStaleness(
          organizationId,
          deployment.id
        );

      expect(result).not.toBeNull();

      expect(
        result?.deploymentRevisionId
      ).toBe(revision.id);

      expect(
        result?.latestRevisionId
      ).toBe(newerRevision.id);

      expect(
        result?.deploymentRevisionNumber
      ).toBe(revision.revisionNumber);

      expect(
        result?.latestRevisionNumber
      ).toBe(
        newerRevision.revisionNumber
      );

      expect(result?.isStale).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not report stale when another organization has newer revisions", async () => {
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
          "Stale Owner Organization",
          `stale-owner-${timestamp}`,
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
          "Stale Other Organization",
          `stale-other-${timestamp}`,
          "voice-ai",
        ]
      );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const {
        agent,
        deployment,
      } = await createDeployedRevision(
        ownerOrganizationId
      );

      const otherAgent =
        await createAgent({
          organizationId:
            otherOrganizationId,
          agentTypeKey:
            "restaurant_order",
          agentTypeVersion: 1,
          name: "Other Organization Agent",
          configuration:
            initialConfiguration,
        });

      await createAgentRevision(
        otherAgent,
        null
      );

      const result =
        await getDeploymentStaleness(
          ownerOrganizationId,
          deployment.id
        );

      expect(result).not.toBeNull();
      expect(result?.agentId).toBe(
        agent.id
      );
      expect(result?.isStale).toBe(false);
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

  it("returns null when the deployment does not belong to the organization", async () => {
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
          "Stale Access Owner",
          `stale-access-owner-${timestamp}`,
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
          "Stale Access Other",
          `stale-access-other-${timestamp}`,
          "voice-ai",
        ]
      );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const { deployment } =
        await createDeployedRevision(
          ownerOrganizationId
        );

      const result =
        await getDeploymentStaleness(
          otherOrganizationId,
          deployment.id
        );

      expect(result).toBeNull();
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