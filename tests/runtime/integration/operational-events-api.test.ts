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
  createOperationalEvent,
} from "../../../src/control-plane/operations/service";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "operational-events-api-user",
      email:
        "operational-events-api@example.com",
      name:
        "Operational Events API User",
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
        "operational-events-api-user",
      email:
        "operational-events-api@example.com",
      fullName:
        "Operational Events API User",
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

async function createOrganization(
  suffix: string
): Promise<string> {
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
        `Operational Events ${suffix}`,
        `operational-events-${suffix}-${Date.now()}`,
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

describe(
  "Operational events API",
  () => {
    it(
      "returns organization-scoped events and filters by correlation",
      async () => {
        const organizationId =
          await createOrganization(
            "owner"
          );

        try {
          const eventA =
            await createOperationalEvent({
              organizationId,
              level:
                "info",
              eventType:
                "call.created",
              message:
                "Call created",
              correlationId:
                "corr-owner-a",
            });

          await createOperationalEvent({
            organizationId,
            level:
              "error",
            eventType:
              "call.failed",
            message:
              "Call failed",
            correlationId:
              "corr-owner-b",
          });

          const response =
            await fetch(
              `${baseUrl}/api/operations/events?correlationId=corr-owner-a`,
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
            body.events
          ).toHaveLength(1);

          expect(
            body.events[0].id
          ).toBe(eventA.id);

          expect(
            body.events[0].correlationId
          ).toBe(
            "corr-owner-a"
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
      "does not expose another organization's events",
      async () => {
        const ownerOrganizationId =
          await createOrganization(
            "owner-isolation"
          );

        const foreignOrganizationResult =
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
              "Foreign Operational Events",
              `foreign-operational-events-${Date.now()}`,
              "voice-ai",
            ]
          );

        const foreignOrganizationId =
          foreignOrganizationResult.rows[0].id;

        try {
          await createOperationalEvent({
            organizationId:
              foreignOrganizationId,
            level:
              "error",
            eventType:
              "security.test",
            message:
              "Foreign event",
            correlationId:
              "foreign-only",
          });

          const response =
            await fetch(
              `${baseUrl}/api/operations/events`,
              {
                headers: {
                  Authorization:
                    `Bearer ${TEST_TOKEN}`,
                  "X-Organization-Id":
                    ownerOrganizationId,
                },
              }
            );

          expect(
            response.status
          ).toBe(200);

          const body =
            await response.json();

          expect(
            body.events.some(
              (event: any) =>
                event.correlationId ===
                "foreign-only"
            )
          ).toBe(false);
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = ANY($1::uuid[])
            `,
            [[
              ownerOrganizationId,
              foreignOrganizationId,
            ]]
          );
        }
      }
    );
  }
);
