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
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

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
      sub: "deployment-list-test-user",
      email: "deployment-list-test@example.com",
      name: "Deployment List Test User",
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
        "deployment-list-test-user",
      email:
        "deployment-list-test@example.com",
      fullName:
        "Deployment List Test User",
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

async function createOrganization() {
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
        `Deployment List Organization ${timestamp}`,
        `deployment-list-${timestamp}-${random}`,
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
      "admin",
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
    name: "API Deployment List Agent",
    configuration: {
      business_name:
        "Deployment List Restaurant",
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

  return {
    agentId: agent.id,
    deploymentId: deployment.id,
  };
}

describe(
  "Deployment list API",
  () => {
    it(
      "lists deployments for the requested organization and agent",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const {
            agentId,
            deploymentId,
          } =
            await createActiveDeployment(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/agents/${agentId}`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationId,
                },
              }
            );

          expect(
            response.status
          ).toBe(200);

          const body =
            await response.json();

          expect(
            body.deployments
          ).toBeInstanceOf(Array);

          expect(
            body.deployments
          ).toHaveLength(1);

          expect(
            body.deployments[0].id
          ).toBe(deploymentId);

          expect(
            body.deployments[0].status
          ).toBe("active");

          expect(
            body.deployments[0].environment
          ).toBe("production");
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
      "does not expose another organization's deployments",
      async () => {
        const ownerOrganizationId =
          await createOrganization();

        const otherOrganizationResult =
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
              `Other Deployment Org ${Date.now()}`,
              `other-deployment-${Date.now()}`,
              "voice-ai",
            ]
          );

        const otherOrganizationId =
          otherOrganizationResult
            .rows[0].id;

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
            otherOrganizationId,
            testUserId,
            "admin",
          ]
        );

        try {
          const {
            agentId,
            deploymentId,
          } =
            await createActiveDeployment(
              ownerOrganizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/deployments/agents/${agentId}`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    otherOrganizationId,
                },
              }
            );

          expect(
            response.status
          ).toBe(200);

          const body =
            await response.json();

          expect(
            body.deployments
          ).toEqual([]);

          expect(
            body.deployments.some(
              (deployment: any) =>
                deployment.id ===
                deploymentId
            )
          ).toBe(false);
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
      "rejects requests without authentication",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const agentResult =
            await db.query(
              `
              INSERT INTO agents (
                organization_id,
                agent_type_key,
                agent_type_version,
                name,
                configuration
              )
              VALUES (
                $1,
                'restaurant_order',
                1,
                'Unauthenticated Test Agent',
                $2
              )
              RETURNING id
              `,
              [
                organizationId,
                JSON.stringify({
                  business_name:
                    "Unauthenticated Restaurant",
                  language:
                    "roman_urdu",
                  voice: "Kore",
                }),
              ]
            );

          const agentId =
            agentResult.rows[0].id;

          const response =
            await fetch(
              `${baseUrl}/api/deployments/agents/${agentId}`,
              {
                headers: {
                  "X-Organization-Id":
                    organizationId,
                },
              }
            );

          expect(
            response.status
          ).toBe(401);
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