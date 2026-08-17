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

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: "test-execution-api-user",
      email:
        "test-execution-api@example.com",
      name: "Test Execution API User",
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
        "test-execution-api-user",
      email:
        "test-execution-api@example.com",
      fullName:
        "Test Execution API User",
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
            () =>
              resolve(
                httpServer
              )
          );
      }
    );

  const address =
    server.address();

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
  slug: string,
  role:
    | "owner"
    | "admin"
    | "manager"
    | "agent_manager"
    | "viewer" = "admin"
) {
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
        `Test Execution API ${slug}`,
        `test-execution-api-${slug}-${Date.now()}`,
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

async function createRevision(
  organizationId: string
) {
  const agent =
    await createAgent({
      organizationId,
      agentTypeKey:
        "restaurant_order",
      agentTypeVersion: 1,
      name:
        "Test Execution API Agent",
      configuration: {
        business_name:
          "Test Execution Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
    });

  const revision =
    await createAgentRevision(
      agent,
      testUserId
    );

  return {
    agent,
    revision,
  };
}

describe(
  "Test execution API",
  () => {
    it(
      "creates and lists test executions for an organization",
      async () => {
        const organizationId =
          await createOrganization(
            "create-list"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            organizationId
          );

          const createResponse =
            await fetch(
              `${baseUrl}/api/agents/${agent.id}/test-executions`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "Content-Type":
                    "application/json",
                  "X-Organization-Id":
                    organizationId,
                },
                body: JSON.stringify({
                  revisionId:
                    revision.id,
                  provider:
                    "gemini",
                }),
              }
            );

          expect(
            createResponse.status
          ).toBe(201);

          const created =
            await createResponse.json();

          expect(
            created.execution
          ).toBeDefined();

          expect(
            created.execution.organizationId
          ).toBe(
            organizationId
          );

          expect(
            created.execution.agentId
          ).toBe(agent.id);

          expect(
            created.execution.revisionId
          ).toBe(revision.id);

          expect(
            created.execution.status
          ).toBe("pending");

          const listResponse =
            await fetch(
              `${baseUrl}/api/agents/${agent.id}/test-executions`,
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
            listResponse.status
          ).toBe(200);

          const listed =
            await listResponse.json();

          expect(
            listed.executions
          ).toHaveLength(1);

          expect(
            listed.executions[0].id
          ).toBe(
            created.execution.id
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
      "does not allow a revision from another organization",
      async () => {
        const ownerOrganizationId =
          await createOrganization(
            "owner"
          );

        const otherOrganizationId =
          await createOrganization(
            "other"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            ownerOrganizationId
          );

          const response =
            await fetch(
              `${baseUrl}/api/agents/${agent.id}/test-executions`,
              {
                method: "POST",
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "Content-Type":
                    "application/json",
                  "X-Organization-Id":
                    otherOrganizationId,
                },
                body: JSON.stringify({
                  revisionId:
                    revision.id,
                  provider:
                    "gemini",
                }),
              }
            );

          expect(
            response.status
          ).toBe(422);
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
      "rejects unauthenticated creation",
      async () => {
        const organizationId =
          await createOrganization(
            "unauthenticated"
          );

        try {
          const {
            agent,
            revision,
          } = await createRevision(
            organizationId
          );

          const response =
            await fetch(
              `${baseUrl}/api/agents/${agent.id}/test-executions`,
              {
                method: "POST",
                headers: {
                  "Content-Type":
                    "application/json",
                  "X-Organization-Id":
                    organizationId,
                },
                body: JSON.stringify({
                  revisionId:
                    revision.id,
                  provider:
                    "gemini",
                }),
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
