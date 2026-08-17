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
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { provisionUserFromKeycloak } from "../../../src/auth/user-identity";
import { apiRouter } from "../../../src/api/router";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import { createAgentDeployment } from "../../../src/control-plane/agents/deployment-service";
import { deployAgent } from "../../../src/control-plane/agents/deployment-orchestrator";

const TEST_TOKEN = "test-operational-read-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: "agent-operational-read-user",
      email: "agent-operational-read@example.com",
      name: "Agent Operational Read User",
    }),
  })
);

let app: express.Express;
let server: http.Server;
let baseUrl: string;
let testUserId: string;

beforeAll(async () => {
  await runPostgresMigrations();

  const user = await provisionUserFromKeycloak({
    keycloakSubject: "agent-operational-read-user",
    email: "agent-operational-read@example.com",
    fullName: "Agent Operational Read User",
  });

  testUserId = user.id;

  app = express();
  app.use(express.json());
  app.use("/api", apiRouter);

  server = await new Promise<http.Server>((resolve) => {
    const httpServer = app.listen(
      0,
      "127.0.0.1",
      () => resolve(httpServer)
    );
  });

  const address = server.address();

  if (!address || typeof address === "string") {
    throw new Error("Failed to resolve test server address");
  }

  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  await db.query(
    `
      DELETE FROM users
      WHERE id = $1
    `,
    [testUserId]
  );
});

async function createOrganization(slug: string) {
  const result = await db.query(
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
      `Operational Read ${slug}`,
      `operational-read-${slug}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      "voice-ai",
    ]
  );

  const organizationId = result.rows[0].id;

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

async function createAgentWithRevision(
  organizationId: string
) {
  const agent = await createAgent({
    organizationId,
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Operational Read Agent",
    configuration: {
      business_name: "Operational Read Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },
  });

  const revision = await createAgentRevision(
    agent,
    testUserId
  );

  return {
    agent,
    revision,
  };
}

describe(
  "Agent operational read API",
  () => {
    it(
      "returns agent readiness",
      async () => {
        const organizationId =
          await createOrganization("readiness");

        try {
          const { agent } =
            await createAgentWithRevision(
              organizationId
            );

          const response = await fetch(
            `${baseUrl}/api/agents/${agent.id}/readiness`,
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

          const body = await response.json();

          expect(body.readiness).toBeDefined();
          expect(body.readiness.ready).toBe(true);
          expect(body.readiness.issues).toEqual([]);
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
      "returns deployment staleness",
      async () => {
        const organizationId =
          await createOrganization("staleness");

        try {
          const { agent, revision } =
            await createAgentWithRevision(
              organizationId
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

          const response = await fetch(
            `${baseUrl}/api/deployments/${deployment.id}/staleness`,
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

          const body = await response.json();

          expect(body.staleness).toBeDefined();
          expect(
            body.staleness.deploymentId
          ).toBe(deployment.id);

          expect(
            body.staleness.agentId
          ).toBe(agent.id);

          expect(
            body.staleness.isStale
          ).toBe(false);

          expect(
            body.staleness.deploymentRevisionId
          ).toBe(revision.id);

          expect(
            body.staleness.latestRevisionId
          ).toBe(revision.id);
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
      "does not expose readiness across organizations",
      async () => {
        const ownerOrganizationId =
          await createOrganization("owner");

        const otherOrganizationId =
          await createOrganization("other");

        try {
          const { agent } =
            await createAgentWithRevision(
              ownerOrganizationId
            );

          const response = await fetch(
            `${baseUrl}/api/agents/${agent.id}/readiness`,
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
  }
);
