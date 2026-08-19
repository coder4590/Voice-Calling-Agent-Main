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
  completeCall,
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

import {
  saveCallLog,
} from "../../../src/db/ordersStore";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "call-read-test-user",
      email:
        "call-read-test@example.com",
      name:
        "Call Read Test User",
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
        "call-read-test-user",
      email:
        "call-read-test@example.com",
      fullName:
        "Call Read Test User",
    });

  testUserId =
    user.id;

  app = express();

  app.use(express.json());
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
        `Call Read Organization ${timestamp}`,
        `call-read-${timestamp}-${random}`,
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
  organizationId: string,
  suffix: string
) {
  const agent =
    await createAgent({
      organizationId,
      agentTypeKey:
        "restaurant_order",
      agentTypeVersion: 1,
      name:
        `Call Agent ${suffix}`,
      configuration: {
        business_name:
          `Call History Restaurant ${suffix}`,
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

function buildLegacyCallLog(
  organizationId: string,
  suffix: string,
  durationSeconds = 0,
  totalTokens = 30,
  estimatedCostUSD = 0,
  estimatedCostPKR = 0
) {
  return {
    id:
      `call-read-${suffix}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`,

    callerId:
      `caller-${suffix}`,

    organizationId,

    agentId:
      `agent-${suffix}`,

    revisionId:
      `revision-${suffix}`,

    deploymentId:
      `deployment-${suffix}`,

    agentName:
      `Call Agent ${suffix}`,

    voiceName:
      "Kore",

    startTime:
      new Date().toISOString(),

    transcript: [],

    status:
      "COMPLETED" as const,

    durationSeconds,

    tokenMetrics: {
      inputTokens:
        Math.floor(
          totalTokens / 3
        ),

      outputTokens:
        totalTokens -
        Math.floor(
          totalTokens / 3
        ),

      totalTokens,

      estimatedCostUSD,

      estimatedCostPKR,
    },
  };
}

describe(
  "Call read API",
  () => {
    it(
      "returns only calls belonging to the organization",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        try {
          const callA =
            await createCanonicalCall(
              organizationA,
              "A"
            );

          const callB =
            await createCanonicalCall(
              organizationB,
              "B"
            );

          const response =
            await fetch(
              `${baseUrl}/api/calls`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationA,
                },
              }
            );

          expect(
            response.status
          ).toBe(200);

          const body =
            await response.json();

          expect(
            body.calls
          ).toHaveLength(1);

          expect(
            body.calls[0].id
          ).toBe(
            callA.id
          );

          expect(
            body.calls[0].organizationId
          ).toBe(
            organizationA
          );

          expect(
            body.calls[0].agentId
          ).toBe(
            callA.agentId
          );

          expect(
            body.calls[0].revisionId
          ).toBe(
            callA.revisionId
          );

          expect(
            body.calls[0].deploymentId
          ).toBe(
            callA.deploymentId
          );

          expect(
            body.calls.some(
              (call: any) =>
                call.id ===
                callB.id
            )
          ).toBe(false);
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
      "returns usage totals only for the organization",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        try {
          const callA =
            buildLegacyCallLog(
              organizationA,
              "usage-A",
              100,
              300,
              1.25,
              348.125
            );

          const callB =
            buildLegacyCallLog(
              organizationB,
              "usage-B",
              900,
              2700,
              9.75,
              2715.375
            );

          await saveCallLog(
            callA
          );

          await saveCallLog(
            callB
          );

          const response =
            await fetch(
              `${baseUrl}/api/calls/usage`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    organizationA,
                },
              }
            );

          expect(
            response.status
          ).toBe(200);

          const body =
            await response.json();

          expect(
            body.usage
          ).toEqual({
            organizationId:
              organizationA,

            totalCalls:
              1,

            totalVoiceSeconds:
              100,

            totalTokens:
              300,

            estimatedCostUSD:
              1.25,

            estimatedCostPKR:
              348.125,
          });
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
  "supports pagination and call history filters",
  async () => {
    const organizationId =
      await createOrganization();

    try {
      const callA =
        await createCanonicalCall(
          organizationId,
          "pagination-A"
        );

      const callB =
        await createCanonicalCall(
          organizationId,
          "pagination-B"
        );

      await createCanonicalCall(
        organizationId,
        "pagination-C"
      );

      await completeCall(
        organizationId,
        callB.id
      );

      const filteredResponse =
        await fetch(
          `${baseUrl}/api/calls?status=active&provider=gemini&direction=inbound&page=1&limit=2`,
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
        filteredResponse.status
      ).toBe(200);

      const filteredBody =
        await filteredResponse.json();

      expect(
        filteredBody.calls
      ).toHaveLength(2);

      expect(
        filteredBody.calls.every(
          (call: any) =>
            call.status ===
              "active" &&
            call.provider ===
              "gemini" &&
            call.direction ===
              "inbound" &&
            call.organizationId ===
              organizationId
        )
      ).toBe(true);

      expect(
        filteredBody.calls.map(
          (call: any) =>
            call.id
        )
      ).toContain(
        callA.id
      );

      expect(
        filteredBody.calls.map(
          (call: any) =>
            call.id
        )
      ).not.toContain(
        callB.id
      );

      expect(
        filteredBody.pagination
      ).toEqual({
        page: 1,
        limit: 2,
        total: 2,
        totalPages: 1,
      });

      const paginatedResponse =
        await fetch(
          `${baseUrl}/api/calls?page=2&limit=2`,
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
        paginatedResponse.status
      ).toBe(200);

      const paginatedBody =
        await paginatedResponse.json();

      expect(
        paginatedBody.calls
      ).toHaveLength(1);

      expect(
        paginatedBody.pagination
      ).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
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
      "isolates calls and usage across organizations",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        try {
          const canonicalCallA =
            await createCanonicalCall(
              organizationA,
              "isolation-A"
            );

          const canonicalCallB =
            await createCanonicalCall(
              organizationB,
              "isolation-B"
            );

          const legacyCallA =
            buildLegacyCallLog(
              organizationA,
              "isolation-A",
              60,
              300,
              1,
              278.5
            );

          const legacyCallB =
            buildLegacyCallLog(
              organizationB,
              "isolation-B",
              120,
              600,
              2,
              557
            );

          await saveCallLog(
            legacyCallA
          );

          await saveCallLog(
            legacyCallB
          );

          const headersA = {
            Authorization:
              `Bearer ${TEST_TOKEN}`,
            "X-Organization-Id":
              organizationA,
          };

          const headersB = {
            Authorization:
              `Bearer ${TEST_TOKEN}`,
            "X-Organization-Id":
              organizationB,
          };

          const [
            callsAResponse,
            usageAResponse,
            callsBResponse,
            usageBResponse,
          ] =
            await Promise.all([
              fetch(
                `${baseUrl}/api/calls`,
                {
                  headers:
                    headersA,
                }
              ),

              fetch(
                `${baseUrl}/api/calls/usage`,
                {
                  headers:
                    headersA,
                }
              ),

              fetch(
                `${baseUrl}/api/calls`,
                {
                  headers:
                    headersB,
                }
              ),

              fetch(
                `${baseUrl}/api/calls/usage`,
                {
                  headers:
                    headersB,
                }
              ),
            ]);

          expect(
            callsAResponse.status
          ).toBe(200);

          expect(
            usageAResponse.status
          ).toBe(200);

          expect(
            callsBResponse.status
          ).toBe(200);

          expect(
            usageBResponse.status
          ).toBe(200);

          const callsA =
            await callsAResponse.json();

          const usageA =
            await usageAResponse.json();

          const callsB =
            await callsBResponse.json();

          const usageB =
            await usageBResponse.json();

          expect(
            callsA.calls.map(
              (call: any) =>
                call.id
            )
          ).toContain(
            canonicalCallA.id
          );

          expect(
            callsA.calls.map(
              (call: any) =>
                call.id
            )
          ).not.toContain(
            canonicalCallB.id
          );

          expect(
            callsB.calls.map(
              (call: any) =>
                call.id
            )
          ).toContain(
            canonicalCallB.id
          );

          expect(
            callsB.calls.map(
              (call: any) =>
                call.id
            )
          ).not.toContain(
            canonicalCallA.id
          );

          expect(
            usageA.usage
              .totalCalls
          ).toBe(1);

          expect(
            usageA.usage
              .totalVoiceSeconds
          ).toBe(60);

          expect(
            usageA.usage
              .totalTokens
          ).toBe(300);

          expect(
            usageB.usage
              .totalCalls
          ).toBe(1);

          expect(
            usageB.usage
              .totalVoiceSeconds
          ).toBe(120);

          expect(
            usageB.usage
              .totalTokens
          ).toBe(600);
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
  "rejects invalid pagination parameters",
  async () => {
    const organizationId =
      await createOrganization();

    try {
      const response =
        await fetch(
          `${baseUrl}/api/calls?page=abc&limit=-1`,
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
      ).toBe(400);

      const body =
        await response.json();

      expect(
        body.error
      ).toBe(
        "invalid_request"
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
  "rejects invalid call filters",
  async () => {
    const organizationId =
      await createOrganization();

    try {
      const statusResponse =
        await fetch(
          `${baseUrl}/api/calls?status=unknown`,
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
        statusResponse.status
      ).toBe(400);

      const statusBody =
        await statusResponse.json();

      expect(
        statusBody.error
      ).toBe(
        "invalid_request"
      );

      const directionResponse =
        await fetch(
          `${baseUrl}/api/calls?direction=sideways`,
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
        directionResponse.status
      ).toBe(400);

      const directionBody =
        await directionResponse.json();

      expect(
        directionBody.error
      ).toBe(
        "invalid_request"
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
      "rejects an unauthenticated call read",
      async () => {
        const organizationId =
          await createOrganization();

        try {
          const response =
            await fetch(
              `${baseUrl}/api/calls`,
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
      "rejects a call read without organization context",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/calls`,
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