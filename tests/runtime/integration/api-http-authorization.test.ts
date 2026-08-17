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

vi.mock("../../../src/auth/keycloak/verifier", () => ({
  verifyKeycloakToken: async () => ({
    sub: "api-http-auth-test-user",
    email: "api-http-auth-test@example.com",
    name: "API HTTP Auth Test User",
  }),
}));

const TEST_TOKEN = "test-access-token";

let app: express.Express;
let server: http.Server;
let baseUrl: string;
let testUserId: string;

beforeAll(async () => {
  await runPostgresMigrations();

  const user = await provisionUserFromKeycloak({
    keycloakSubject: "api-http-auth-test-user",
    email: "api-http-auth-test@example.com",
    fullName: "API HTTP Auth Test User",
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

  const organizationResult = await db.query(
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
      `API Auth Organization ${timestamp}`,
      `api-auth-${timestamp}-${random}`,
      "voice-ai",
    ]
  );

  const organizationId =
    organizationResult.rows[0].id;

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

async function createTestDeployment(
  organizationId: string
) {
  const agentResult = await db.query(
    `
    INSERT INTO agents (
      organization_id,
      agent_type_key,
      agent_type_version,
      name,
      description,
      configuration
    )
    VALUES (
      $1,
      'restaurant_order',
      1,
      $2,
      NULL,
      $3
    )
    RETURNING id
    `,
    [
      organizationId,
      "API Authorization Agent",
      JSON.stringify({
        business_name: "API Test Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      }),
    ]
  );

  const agentId = agentResult.rows[0].id;

  const revisionResult = await db.query(
    `
    SELECT id
    FROM agent_revisions
    WHERE organization_id = $1
      AND agent_id = $2
    ORDER BY revision_number DESC
    LIMIT 1
    `,
    [organizationId, agentId]
  );

  if (revisionResult.rows.length === 0) {
    const revisionInsert =
      await db.query(
        `
        INSERT INTO agent_revisions (
          organization_id,
          agent_id,
          revision_number,
          agent_name,
          agent_type_key,
          agent_type_version,
          configuration,
          capabilities,
          runtime_profile
        )
        VALUES (
          $1,
          $2,
          1,
          'API Authorization Agent',
          'restaurant_order',
          1,
          $3,
          $4,
          'voice_ordering_v1'
        )
        RETURNING id
        `,
        [
          organizationId,
          agentId,
          JSON.stringify({
            business_name:
              "API Test Restaurant",
            language: "roman_urdu",
            voice: "Kore",
          }),
          JSON.stringify([
            "menu.read",
            "inventory.check",
            "order.create",
            "order.update",
            "promotion.apply",
          ]),
        ]
      );

    return {
      agentId,
      revisionId:
        revisionInsert.rows[0].id,
    };
  }

  return {
    agentId,
    revisionId:
      revisionResult.rows[0].id,
  };
}

async function request(
  path: string,
  init: RequestInit = {}
) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${TEST_TOKEN}`,
      "content-type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

describe("HTTP API authorization", () => {
  it("rejects unauthenticated deployment operations", async () => {
    const response = await fetch(
      `${baseUrl}/api/deployments/some-id/deploy`,
      {
        method: "POST",
      }
    );

    expect(response.status).toBe(401);

    const body = await response.json();

    expect(body.error).toBe("unauthorized");
  });

  it("blocks viewers from deployment operations", async () => {
    const organizationId =
      await createOrganization("viewer");

    try {
      const response = await request(
        "/api/deployments/some-id/deploy",
        {
          method: "POST",
          headers: {
            "x-organization-id":
              organizationId,
          },
        }
      );

      expect(response.status).toBe(403);

      const body = await response.json();

      expect(body.error).toBe("forbidden");
      expect(body.message).toBe(
        "Insufficient organization role"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("allows managers to execute deployment operations", async () => {
    const organizationId =
      await createOrganization("manager");

    try {
      const {
        agentId,
        revisionId,
      } = await createTestDeployment(
        organizationId
      );

      const createResponse = await request(
        "/api/deployments",
        {
          method: "POST",
          headers: {
            "x-organization-id":
              organizationId,
            "Idempotency-Key":
              `api-manager-deploy-${Date.now()}`,
          },
          body: JSON.stringify({
            agentId,
            revisionId,
            environment: "production",
            provider: "gemini",
          }),
        }
      );

      expect(createResponse.status).toBe(201);

      const createBody =
        await createResponse.json();

      expect(
        createBody.deployment
      ).toBeDefined();

      const deploymentId =
        createBody.deployment.id;

      const deployResponse = await request(
        `/api/deployments/${deploymentId}/deploy`,
        {
          method: "POST",
          headers: {
            "x-organization-id":
              organizationId,
          },
        }
      );

      expect(deployResponse.status).toBe(200);

      const deployBody =
        await deployResponse.json();

      expect(
        deployBody.deployment.status
      ).toBe("active");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("blocks viewers from modifying agents", async () => {
    const organizationId =
      await createOrganization("viewer");

    try {
      const {
        agentId,
      } = await createTestDeployment(
        organizationId
      );

      const response = await request(
        `/api/agents/${agentId}`,
        {
          method: "PATCH",
          headers: {
            "x-organization-id":
              organizationId,
          },
          body: JSON.stringify({
            name: "Should Be Blocked",
          }),
        }
      );

      expect(response.status).toBe(403);

      const body = await response.json();

      expect(body.error).toBe("forbidden");
      expect(body.message).toBe(
        "Insufficient organization role"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("allows admins to modify agents", async () => {
    const organizationId =
      await createOrganization("admin");

    try {
      const {
        agentId,
      } = await createTestDeployment(
        organizationId
      );

      const response = await request(
        `/api/agents/${agentId}`,
        {
          method: "PATCH",
          headers: {
            "x-organization-id":
              organizationId,
          },
          body: JSON.stringify({
            name: "Admin Updated Agent",
          }),
        }
      );

      expect(response.status).toBe(200);

      const body = await response.json();

      expect(body.agent.name).toBe(
        "Admin Updated Agent"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("blocks access from an organization the user does not belong to", async () => {
  const organizationId =
    await createOrganization("viewer");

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
        `Unauthorized Organization ${Date.now()}`,
        `unauthorized-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
        "voice-ai",
      ]
    );

  const otherOrganizationId =
    otherOrganizationResult.rows[0].id;

  try {
    const response = await request(
      "/api/agents",
      {
        headers: {
          "x-organization-id":
            otherOrganizationId,
        },
      }
    );

    expect(response.status).toBe(403);

    const body = await response.json();

    expect(body.error).toBe("forbidden");
    expect(body.message).toBe(
      "User does not belong to this organization"
    );

      const auditResult = await db.query(
        `
        SELECT action,
               actor_user_id,
               metadata
        FROM audit_events
        WHERE organization_id = $1
          AND action = $2
        ORDER BY created_at DESC
        LIMIT 1
        `,
        [
          otherOrganizationId,
          "security.authorization.denied",
        ]
      );

      expect(auditResult.rows.length).toBe(1);

      expect(
        auditResult.rows[0].actor_user_id
      ).toBe(testUserId);

      expect(
        auditResult.rows[0].metadata
      ).toMatchObject({
        reason: "organization_membership_missing",
      });
  } finally {
    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [organizationId]
    );

    await db.query(
      "DELETE FROM organizations WHERE id = $1",
      [otherOrganizationId]
    );
  }
});
});
