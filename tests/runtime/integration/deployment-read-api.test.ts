import express from "express";
import http from "http";
import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import {
  runPostgresMigrations,
} from "../../../src/db/postgres/migrator";

import {
  provisionUserFromKeycloak,
} from "../../../src/auth/user-identity";

import {
  apiRouter,
} from "../../../src/api/router";

import {
  createAgent,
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

const TEST_TOKEN = "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: "deployment-read-test-user",
      email: "deployment-read-test@example.com",
      name: "Deployment Read Test User",
    }),
  })
);

let app: express.Express;
let server: http.Server;
let baseUrl: string;
let testUserId: string;

beforeAll(async () => {
  await runPostgresMigrations();

  const user =
    await provisionUserFromKeycloak({
      keycloakSubject:
        "deployment-read-test-user",
      email:
        "deployment-read-test@example.com",
      fullName:
        "Deployment Read Test User",
    });

  testUserId = user.id;

  app = express();

  app.use(express.json());
  app.use("/api", apiRouter);

  server =
    await new Promise<http.Server>(
      (resolve) => {
        const httpServer =
          app.listen(
            0,
            "127.0.0.1",
            () => resolve(httpServer)
          );
      }
    );

  const address = server.address();

  if (
    !address ||
    typeof address === "string"
  ) {
    throw new Error(
      "Failed to resolve test server address"
    );
  }

  baseUrl =
    `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>(
    (resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    }
  );

  await db.query(
    `
    DELETE FROM users
    WHERE id = $1
    `,
    [testUserId]
  );
});

async function createOrganization(
  role:
    | "owner"
    | "admin"
    | "manager"
    | "agent_manager"
    | "viewer"
) {
  const timestamp = Date.now();
  const random = Math.random()
    .toString(36)
    .slice(2, 8);

  const result =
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
        `Deployment Read Organization ${timestamp}`,
        `deployment-read-${timestamp}-${random}`,
        "voice-ai",
      ]
    );

  const organizationId =
    result.rows[0].id;

  await db.query(
    `
    INSERT INTO organization_members (
      organization_id,
      user_id,
      role
    )
    VALUES ($1, $2, $3)
    `,
    [
      organizationId,
      testUserId,
      role,
    ]
  );

  return organizationId;
}

async function createActiveDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Deployment Read Agent",
    configuration: {
      business_name:
        "Deployment Read Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },
  });

  const revision =
    await createAgentRevision(
      agent,
      testUserId
    );

  const deployment =
    await createAgentDeployment(
      revision,
      {
        environment: "production",
        provider: "gemini",
        createdBy: testUserId,
      }
    );

  await deployAgent(
    organizationId,
    deployment.id,
    testUserId
  );

  return deployment;
}

describe("Deployment read API", () => {
  it("returns a deployment belonging to the organization", async () => {
    const organizationId =
      await createOrganization("admin");

    try {
      const deployment =
        await createActiveDeployment(
          organizationId
        );

      const response =
        await fetch(
          `${baseUrl}/api/deployments/${deployment.id}`,
          {
            headers: {
              Authorization:
                `Bearer ${TEST_TOKEN}`,
              "X-Organization-Id":
                organizationId,
            },
          }
        );

      expect(response.status).toBe(200);

      const body =
        await response.json();

      expect(body.deployment).toBeDefined();

      expect(
        body.deployment.id
      ).toBe(deployment.id);

      expect(
        body.deployment.organizationId
      ).toBe(organizationId);

      expect(
        body.deployment.status
      ).toBe("active");

      expect(
        body.deployment.agentName
      ).toBe("Deployment Read Agent");
    } finally {
      await db.query(
        `
        DELETE FROM organizations
        WHERE id = $1
        `,
        [organizationId]
      );
    }
  });

  it("does not expose a deployment through another organization", async () => {
    const ownerOrganizationId =
      await createOrganization("admin");

    const otherOrganizationId =
      await createOrganization("viewer");

    try {
      const deployment =
        await createActiveDeployment(
          ownerOrganizationId
        );

      const response =
        await fetch(
          `${baseUrl}/api/deployments/${deployment.id}`,
          {
            headers: {
              Authorization:
                `Bearer ${TEST_TOKEN}`,
              "X-Organization-Id":
                otherOrganizationId,
            },
          }
        );

      expect(response.status).toBe(404);

      const body =
        await response.json();

      expect(body.error).toBe(
        "not_found"
      );
    } finally {
      await db.query(
        `
        DELETE FROM organizations
        WHERE id IN ($1, $2)
        `,
        [
          ownerOrganizationId,
          otherOrganizationId,
        ]
      );
    }
  });

  it("rejects an unauthenticated deployment read", async () => {
    const organizationId =
      await createOrganization("admin");

    try {
      const deployment =
        await createActiveDeployment(
          organizationId
        );

      const response =
        await fetch(
          `${baseUrl}/api/deployments/${deployment.id}`,
          {
            headers: {
              "X-Organization-Id":
                organizationId,
            },
          }
        );

      expect(response.status).toBe(401);
    } finally {
      await db.query(
        `
        DELETE FROM organizations
        WHERE id = $1
        `,
        [organizationId]
      );
    }
  });

  it("returns 404 for a nonexistent deployment", async () => {
    const organizationId =
      await createOrganization("admin");

    try {
      const nonexistentId =
        "00000000-0000-0000-0000-000000000001";

      const response =
        await fetch(
          `${baseUrl}/api/deployments/${nonexistentId}`,
          {
            headers: {
              Authorization:
                `Bearer ${TEST_TOKEN}`,
              "X-Organization-Id":
                organizationId,
            },
          }
        );

      expect(response.status).toBe(404);

      const body =
        await response.json();

      expect(body.error).toBe(
        "not_found"
      );
    } finally {
      await db.query(
        `
        DELETE FROM organizations
        WHERE id = $1
        `,
        [organizationId]
      );
    }
  });
});