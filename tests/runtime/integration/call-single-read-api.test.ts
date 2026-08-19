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

import { apiRouter } from "../../../src/api/router";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { provisionUserFromKeycloak } from "../../../src/auth/user-identity";

import {
  createCall,
} from "../../../src/control-plane/calls/service";

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "call-single-read-test-user",
      email:
        "call-single-read-test@example.com",
      name:
        "Call Single Read Test User",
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
        "call-single-read-test-user",
      email:
        "call-single-read-test@example.com",
      fullName:
        "Call Single Read Test User",
    });

  testUserId =
    user.id;

  app = express();

  app.use(
    express.json()
  );

  app.use(
    "/api",
    apiRouter
  );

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
    typeof address ===
      "string"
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

async function createOrganization(): Promise<string> {
  const timestamp =
    Date.now();

  const random =
    Math.random()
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
        VALUES (
          $1,
          $2,
          $3
        )
        RETURNING id
      `,
      [
        `Single Call Read ${timestamp}`,
        `single-call-read-${timestamp}-${random}`,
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
      VALUES (
        $1,
        $2,
        $3
      )
    `,
    [
      organizationId,
      testUserId,
      "admin",
    ]
  );

  return organizationId;
}

async function createCanonicalCall(
  organizationId: string
) {
  const agent =
    await createAgent({
      organizationId,
      agentTypeKey:
        "restaurant_order",
      agentTypeVersion: 1,
      name:
        "Single Call Read Agent",
      configuration: {
        business_name:
          "Single Call Read Restaurant",
        language:
          "roman_urdu",
        voice:
          "Kore",
      },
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
        environment:
          "production",
        provider:
          "gemini",
      }
    );

  return createCall({
    organizationId,
    agentId:
      agent.id,
    revisionId:
      revision.id,
    deploymentId:
      deployment.id,
    provider:
      "gemini",
    direction:
      "inbound",
  });
}

describe(
  "Single call read API",
  () => {
    it(
      "returns a canonical call belonging to the organization",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const call =
            await createCanonicalCall(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/calls/${call.id}`,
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
            body.call.id
          ).toBe(
            call.id
          );

          expect(
            body.call.organizationId
          ).toBe(
            organizationId
          );

          expect(
            body.call.agentId
          ).toBe(
            call.agentId
          );

          expect(
            body.call.revisionId
          ).toBe(
            call.revisionId
          );

          expect(
            body.call.deploymentId
          ).toBe(
            call.deploymentId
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
      "does not allow another organization to read the call",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        try {
          const call =
            await createCanonicalCall(
              organizationA
            );

          const response =
            await fetch(
              `${baseUrl}/api/calls/${call.id}`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationB,
                },
              }
            );

          expect(
            response.status
          ).toBe(404);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id IN ($1, $2)
            `,
            [
              organizationA,
              organizationB,
            ]
          );
        }
      }
    );

    it(
      "returns 404 for an unknown call",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const response =
            await fetch(
              `${baseUrl}/api/calls/00000000-0000-0000-0000-000000000000`,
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
          ).toBe(404);

          const body =
            await response.json();

          expect(
            body.error
          ).toBe(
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
      "rejects unauthenticated call reads",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const response =
            await fetch(
              `${baseUrl}/api/calls/00000000-0000-0000-0000-000000000000`,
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

    it(
      "rejects call reads without organization context",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/calls/00000000-0000-0000-0000-000000000000`,
            {
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
              },
            }
          );

        expect(
          response.status
        ).toBe(400);

        const body =
          await response.json();

        expect(
          body.error
        ).toBe(
          "organization_required"
        );
      }
    );
  }
);