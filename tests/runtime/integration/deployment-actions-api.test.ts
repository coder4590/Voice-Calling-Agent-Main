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

const TEST_TOKEN = "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: "deployment-actions-test-user",
      email:
        "deployment-actions-test@example.com",
      name: "Deployment Actions Test User",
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
        "deployment-actions-test-user",
      email:
        "deployment-actions-test@example.com",
      fullName:
        "Deployment Actions Test User",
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
        `Deployment Actions Organization ${timestamp}`,
        `deployment-actions-${timestamp}-${random}`,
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

async function createPendingDeployment(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey:
      "restaurant_order",
    agentTypeVersion: 1,
    name: "Deployment Actions Agent",
    configuration: {
      business_name:
        "Deployment Actions Restaurant",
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

  return deployment;
}

async function createActiveDeployment(
  organizationId: string
) {
  const deployment =
    await createPendingDeployment(
      organizationId
    );

  const response =
    await fetch(
      `${baseUrl}/api/deployments/${deployment.id}/deploy`,
      {
        method: "POST",
        headers: {
          Authorization:
            `Bearer ${TEST_TOKEN}`,
          "X-Organization-Id":
            organizationId,
        },
      }
    );

  if (response.status !== 200) {
    const body =
      await response.text();

    throw new Error(
      `Failed to create active deployment: ${response.status} ${body}`
    );
  }

  return deployment;
}

describe("Deployment actions API", () => {
  it(
    "deploys a pending deployment",
    async () => {
      const organizationId =
        await createOrganization(
          "manager"
        );

      try {
        const deployment =
          await createPendingDeployment(
            organizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/deploy`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationId,
              },
            }
          );

        expect(response.status).toBe(
          200
        );

        const body =
          await response.json();

        expect(
          body.deployment
        ).toBeDefined();

        expect(
          body.deployment.id
        ).toBe(deployment.id);

        expect(
          body.deployment.status
        ).toBe("active");
      } finally {
        await db.query(
          `
          DELETE FROM organizations
          WHERE id = $1
          `,
          [organizationId]
        );
      }
    }
  );

  it(
    "rejects deployment operations for viewers",
    async () => {
      const organizationId =
        await createOrganization(
          "viewer"
        );

      try {
        const deployment =
          await createPendingDeployment(
            organizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/deploy`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationId,
              },
            }
          );

        expect(response.status).toBe(
          403
        );

        const body =
          await response.json();

        expect(body.error).toBe(
          "forbidden"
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
    }
  );

  it(
    "undeploys an active deployment",
    async () => {
      const organizationId =
        await createOrganization(
          "manager"
        );

      try {
        const deployment =
          await createActiveDeployment(
            organizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/undeploy`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationId,
              },
            }
          );

        expect(response.status).toBe(
          200
        );

        const body =
          await response.json();

        expect(
          body.deployment.id
        ).toBe(deployment.id);

        expect(
          body.deployment.status
        ).toBe("stopped");
      } finally {
        await db.query(
          `
          DELETE FROM organizations
          WHERE id = $1
          `,
          [organizationId]
        );
      }
    }
  );

  it(
    "rejects undeploying a non-active deployment",
    async () => {
      const organizationId =
        await createOrganization(
          "manager"
        );

      try {
        const deployment =
          await createPendingDeployment(
            organizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/undeploy`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationId,
              },
            }
          );

        expect(response.status).toBe(
          409
        );

        const body =
          await response.json();

        expect(body.error).toBe(
          "invalid_deployment_state"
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
    }
  );

  it(
    "does not allow another organization to operate the deployment",
    async () => {
      const ownerOrganizationId =
        await createOrganization(
          "manager"
        );

      const otherOrganizationId =
        await createOrganization(
          "manager"
        );

      try {
        const deployment =
          await createPendingDeployment(
            ownerOrganizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/deploy`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  otherOrganizationId,
              },
            }
          );

        expect(response.status).toBe(
          404
        );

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
    }
  );

  it(
    "rejects unauthenticated deployment operations",
    async () => {
      const organizationId =
        await createOrganization(
          "manager"
        );

      try {
        const deployment =
          await createPendingDeployment(
            organizationId
          );

        const response =
          await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/deploy`,
            {
              method: "POST",
              headers: {
                "X-Organization-Id":
                  organizationId,
              },
            }
          );

        expect(response.status).toBe(
          401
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
    }
  );
});