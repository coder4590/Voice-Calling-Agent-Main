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
  getCallLogs,
  saveCallLog,
} from "../../../src/db/ordersStore";

const TEST_TOKEN = "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: "call-read-test-user",
      email: "call-read-test@example.com",
      name: "Call Read Test User",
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
    keycloakSubject: "call-read-test-user",
    email: "call-read-test@example.com",
    fullName: "Call Read Test User",
  });

  testUserId = user.id;

  app = express();

  app.use(express.json());
  app.use("/api", apiRouter);

  server = await new Promise<http.Server>(
    (resolve) => {
      const httpServer = app.listen(
        0,
        "127.0.0.1",
        () => resolve(httpServer)
      );
    }
  );

  const address = server.address();

  if (!address || typeof address === "string") {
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
  const timestamp = Date.now();
  const random = Math.random()
    .toString(36)
    .slice(2, 8);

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

function buildCallLog(
  organizationId: string,
  suffix: string
) {
  return {
    id: `call-read-${suffix}-${Date.now()}`,
    callerId: `caller-${suffix}`,
    organizationId,
    agentId: `agent-${suffix}`,
    revisionId: `revision-${suffix}`,
    deploymentId: `deployment-${suffix}`,
    agentName: `Call Agent ${suffix}`,
    voiceName: "Kore",
    startTime:
      new Date().toISOString(),
    transcript: [],
    status: "COMPLETED" as const,
    tokenMetrics: {
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
    },
  };
}

describe("Call read API", () => {
  it("returns only calls belonging to the organization", async () => {
    const organizationA =
      await createOrganization();

    const organizationB =
      await createOrganization();

    try {
      const callA = buildCallLog(
        organizationA,
        "A"
      );

      const callB = buildCallLog(
        organizationB,
        "B"
      );

      await saveCallLog(callA);
      await saveCallLog(callB);

      const response = await fetch(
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

      expect(response.status).toBe(200);

      const body =
        await response.json();

      expect(body.calls).toHaveLength(1);

      expect(body.calls[0].id).toBe(
        callA.id
      );

      expect(
        body.calls[0].organizationId
      ).toBe(organizationA);

      expect(body.calls[0].agentId).toBe(
        callA.agentId
      );

      expect(
        body.calls[0].revisionId
      ).toBe(callA.revisionId);

      expect(
        body.calls[0].deploymentId
      ).toBe(callA.deploymentId);

      expect(
        body.calls.some(
          (call: any) =>
            call.id === callB.id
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
  });

  it("returns usage totals only for the organization", async () => {
    const organizationA =
      await createOrganization();

    const organizationB =
      await createOrganization();

    try {
      const callA = {
        ...buildCallLog(
          organizationA,
          "usage-A"
        ),
        durationSeconds: 100,
        tokenMetrics: {
          inputTokens: 100,
          outputTokens: 200,
          totalTokens: 300,
          estimatedCostUSD: 1.25,
          estimatedCostPKR: 348.125,
        },
      };

      const callB = {
        ...buildCallLog(
          organizationB,
          "usage-B"
        ),
        durationSeconds: 900,
        tokenMetrics: {
          inputTokens: 900,
          outputTokens: 1800,
          totalTokens: 2700,
          estimatedCostUSD: 9.75,
          estimatedCostPKR: 2715.375,
        },
      };

      await saveCallLog(callA);
      await saveCallLog(callB);

      const response = await fetch(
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

      expect(response.status).toBe(200);

      const body =
        await response.json();

      expect(body.usage).toEqual({
        organizationId:
          organizationA,
        totalCalls: 1,
        totalVoiceSeconds: 100,
        totalTokens: 300,
        estimatedCostUSD: 1.25,
        estimatedCostPKR: 348.125,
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
  });

  it("isolates calls and usage across organizations", async () => {
    const organizationA =
      await createOrganization();

    const organizationB =
      await createOrganization();

    try {
      const callA = {
        ...buildCallLog(
          organizationA,
          "isolation-A"
        ),
        durationSeconds: 60,
        tokenMetrics: {
          inputTokens: 100,
          outputTokens: 200,
          totalTokens: 300,
          estimatedCostUSD: 1,
          estimatedCostPKR: 278.5,
        },
      };

      const callB = {
        ...buildCallLog(
          organizationB,
          "isolation-B"
        ),
        durationSeconds: 120,
        tokenMetrics: {
          inputTokens: 200,
          outputTokens: 400,
          totalTokens: 600,
          estimatedCostUSD: 2,
          estimatedCostPKR: 557,
        },
      };

      await saveCallLog(callA);
      await saveCallLog(callB);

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
      ] = await Promise.all([
        fetch(
          `${baseUrl}/api/calls`,
          { headers: headersA }
        ),
        fetch(
          `${baseUrl}/api/calls/usage`,
          { headers: headersA }
        ),
        fetch(
          `${baseUrl}/api/calls`,
          { headers: headersB }
        ),
        fetch(
          `${baseUrl}/api/calls/usage`,
          { headers: headersB }
        ),
      ]);

      expect(callsAResponse.status).toBe(200);
      expect(usageAResponse.status).toBe(200);
      expect(callsBResponse.status).toBe(200);
      expect(usageBResponse.status).toBe(200);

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
          (call: any) => call.id
        )
      ).toContain(callA.id);

      expect(
        callsA.calls.map(
          (call: any) => call.id
        )
      ).not.toContain(callB.id);

      expect(
        callsB.calls.map(
          (call: any) => call.id
        )
      ).toContain(callB.id);

      expect(
        callsB.calls.map(
          (call: any) => call.id
        )
      ).not.toContain(callA.id);

      expect(
        usageA.usage.totalCalls
      ).toBe(1);

      expect(
        usageA.usage.totalVoiceSeconds
      ).toBe(60);

      expect(
        usageA.usage.totalTokens
      ).toBe(300);

      expect(
        usageB.usage.totalCalls
      ).toBe(1);

      expect(
        usageB.usage.totalVoiceSeconds
      ).toBe(120);

      expect(
        usageB.usage.totalTokens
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
  });

  it("rejects an unauthenticated call read", async () => {
    const organizationId =
      await createOrganization();

    try {
      const response = await fetch(
        `${baseUrl}/api/calls`,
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

  it("rejects a call read without organization context", async () => {
    const response = await fetch(
      `${baseUrl}/api/calls`,
      {
        headers: {
          Authorization:
            `Bearer ${TEST_TOKEN}`,
        },
      }
    );

    expect(response.status).toBe(400);

    const body =
      await response.json();

    expect(body.error).toBe(
      "organization_required"
    );
  });
});
