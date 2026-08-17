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
      sub: "deployment-rollback-api-user",
      email:
        "deployment-rollback-api@example.com",
      name: "Deployment Rollback API User",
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
        "deployment-rollback-api-user",
      email:
        "deployment-rollback-api@example.com",
      fullName:
        "Deployment Rollback API User",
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
        `Rollback API Organization ${timestamp}`,
        `rollback-api-${timestamp}-${random}`,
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

async function createRollbackScenario(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey:
      "restaurant_order",
    agentTypeVersion: 1,
    name: "Rollback API Agent",
    configuration: {
      business_name:
        "Rollback API Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },
  });

  const firstRevision =
    await createAgentRevision(
      agent,
      testUserId
    );

  const firstDeployment =
    await createAgentDeployment(
      firstRevision,
      {
        environment: "production",
        provider: "gemini",
        createdBy: testUserId,
      }
    );

  await deployAgent(
    organizationId,
    firstDeployment.id,
    testUserId
  );

  const updatedAgent = {
    ...agent,
    configuration: {
      business_name:
        "Rollback API Restaurant Updated",
      language: "roman_urdu",
      voice: "Kore",
    },
  };

  const secondRevision =
    await createAgentRevision(
      updatedAgent,
      testUserId
    );

  const secondDeployment =
    await createAgentDeployment(
      secondRevision,
      {
        environment: "production",
        provider: "gemini",
        createdBy: testUserId,
      }
    );

  await deployAgent(
    organizationId,
    secondDeployment.id,
    testUserId
  );

  return {
    agent,
    firstRevision,
    firstDeployment,
    secondRevision,
    secondDeployment,
  };
}

describe(
  "Deployment rollback API",
  () => {
    it(
      "creates a new active deployment from an older revision",
      async () => {
        const organizationId =
          await createOrganization(
            "manager"
          );

        try {
          const scenario =
            await createRollbackScenario(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    scenario
                      .firstRevision.id,
                }),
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
            body.deployment.status
          ).toBe("active");

          expect(
            body.deployment.revisionId
          ).toBe(
            scenario.firstRevision.id
          );

          expect(
            body.deployment.id
          ).not.toBe(
            scenario.secondDeployment.id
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
      "rejects rollback for a viewer",
      async () => {
        const organizationId =
          await createOrganization(
            "viewer"
          );

        try {
          const scenario =
            await createRollbackScenario(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    scenario
                      .firstRevision.id,
                }),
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
      "rejects rollback through another organization",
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
          const scenario =
            await createRollbackScenario(
              ownerOrganizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    otherOrganizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    scenario
                      .firstRevision.id,
                }),
              }
            );

          const body =
            await response.json();

          expect(response.status).toBe(
            404
          );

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
      "rejects rollback to a nonexistent revision",
      async () => {
        const organizationId =
          await createOrganization(
            "manager"
          );

        try {
          const scenario =
            await createRollbackScenario(
              organizationId
            );

          const nonexistentRevisionId =
            "00000000-0000-0000-0000-000000000001";

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    nonexistentRevisionId,
                }),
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
            WHERE id = $1
            `,
            [organizationId]
          );
        }
      }
    );

    it(
      "rejects rollback to the current deployment revision",
      async () => {
        const organizationId =
          await createOrganization(
            "manager"
          );

        try {
          const scenario =
            await createRollbackScenario(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    scenario
                      .secondRevision.id,
                }),
              }
            );

          expect(response.status).toBe(
            409
          );

          const body =
            await response.json();

          expect(body.error).toBe(
            "invalid_rollback"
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
      "rejects unauthenticated rollback",
      async () => {
        const organizationId =
          await createOrganization(
            "manager"
          );

        try {
          const scenario =
            await createRollbackScenario(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/${scenario.secondDeployment.id}/rollback`,
              {
                method: "POST",
                headers: {
                  "X-Organization-Id":
                    organizationId,
                  "Content-Type":
                    "application/json",
                },
                body: JSON.stringify({
                  targetRevisionId:
                    scenario
                      .firstRevision.id,
                }),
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
  }
);