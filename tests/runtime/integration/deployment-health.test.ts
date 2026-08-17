import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
  getAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  getDeploymentHealth,
  reportDeploymentHealth,
} from "../../../src/control-plane/agents/health-service";

const configuration = {
  business_name: "Health Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Health Agent",
    configuration,
  });

  const revision =
    await createAgentRevision(
      agent,
      null
    );

  return createAgentDeployment(
    revision,
    {
      environment: "production",
      provider: "gemini",
    }
  );
}

describe("Deployment health", () => {
  it("starts with unknown health", async () => {
    const slug = `health-unknown-${Date.now()}`;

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
          "Health Unknown Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          organizationId
        );

      const health =
        await getDeploymentHealth(
          organizationId,
          deployment.id
        );

      expect(health?.status).toBe(
        "unknown"
      );

      expect(
        health?.message
      ).toBeNull();

      expect(
        health?.lastCheckedAt
      ).toBeNull();
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("reports healthy status", async () => {
    const slug = `health-healthy-${Date.now()}`;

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
          "Health Healthy Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          organizationId
        );

      const checkedAt =
        new Date();

      const health =
        await reportDeploymentHealth(
          organizationId,
          deployment.id,
          {
            status: "healthy",
            message:
              "Runtime responding normally",
            checkedAt,
          }
        );

      expect(health?.status).toBe(
        "healthy"
      );

      expect(
        health?.message
      ).toBe(
        "Runtime responding normally"
      );

      expect(
        health?.lastCheckedAt?.getTime()
      ).toBe(checkedAt.getTime());
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("supports degraded and unhealthy health states", async () => {
    const slug = `health-states-${Date.now()}`;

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
          "Health States Organization",
          slug,
          "voice-ai",
        ]
      );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const deployment =
        await createDeployment(
          organizationId
        );

      const degraded =
        await reportDeploymentHealth(
          organizationId,
          deployment.id,
          {
            status: "degraded",
            message:
              "Provider latency elevated",
          }
        );

      expect(
        degraded?.status
      ).toBe("degraded");

      const unhealthy =
        await reportDeploymentHealth(
          organizationId,
          deployment.id,
          {
            status: "unhealthy",
            message:
              "Runtime is unreachable",
          }
        );

      expect(
        unhealthy?.status
      ).toBe("unhealthy");

      expect(
        unhealthy?.message
      ).toBe(
        "Runtime is unreachable"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not allow cross-organization health updates", async () => {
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
          "Health Owner Organization",
          `health-owner-${timestamp}`,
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
          "Health Other Organization",
          `health-other-${timestamp}`,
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
          ownerOrganizationId
        );

      const result =
        await reportDeploymentHealth(
          otherOrganizationId,
          deployment.id,
          {
            status: "healthy",
          }
        );

      expect(result).toBeNull();

      const original =
        await getAgentDeployment(
          ownerOrganizationId,
          deployment.id
        );

      expect(
        original?.healthStatus
      ).toBe("unknown");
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