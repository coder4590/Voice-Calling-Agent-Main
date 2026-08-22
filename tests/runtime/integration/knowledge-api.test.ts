import express from "express";
import http from "http";

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { apiRouter } from "../../../src/api/router";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { provisionUserFromKeycloak } from "../../../src/auth/user-identity";

const TEST_TOKEN = "test-access-token";
const TEST_KEYCLOAK_SUBJECT = "knowledge-api-test-user";
const TEST_EMAIL = "knowledge-api-test@example.com";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub: TEST_KEYCLOAK_SUBJECT,
      email: TEST_EMAIL,
      name: "Knowledge API Test User",
    }),
  }),
);

describe(
  "Knowledge API",
  () => {
    let server: http.Server;
    let baseUrl = "";
    let userId = "";
    let organizationA = "";
    let organizationB = "";
    let knowledgeBaseA = "";

    beforeAll(async () => {
      await runPostgresMigrations();

      const user =
        await provisionUserFromKeycloak({
          keycloakSubject:
            TEST_KEYCLOAK_SUBJECT,
          email: TEST_EMAIL,
          fullName:
            "Knowledge API Test User",
        });

      userId = user.id;

      const organizations =
        await db.query<{
          id: string;
          slug: string;
        }>(
          `
            INSERT INTO organizations (
              name,
              slug,
              industry
            )
            VALUES
              ($1, $2, $3),
              ($4, $5, $6)
            RETURNING id, slug
          `,
          [
            "Knowledge API Organization A",
            `knowledge-api-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "restaurant",
            "Knowledge API Organization B",
            `knowledge-api-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "restaurant",
          ],
        );

      organizationA =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "knowledge-api-a-",
            ),
        )?.id ?? "";

      organizationB =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "knowledge-api-b-",
            ),
        )?.id ?? "";

      if (!organizationA || !organizationB) {
        throw new Error(
          "Knowledge API organizations were not created",
        );
      }

      await db.query(
        `
          INSERT INTO organization_members (
            organization_id,
            user_id,
            role
          )
          VALUES
            ($1, $3, 'owner'),
            ($2, $3, 'owner')
        `,
        [
          organizationA,
          organizationB,
          userId,
        ],
      );

      const app = express();

      app.use(express.json());
      app.use("/api", apiRouter);

      server =
        await new Promise<http.Server>(
          (resolve) => {
            const httpServer =
              app.listen(
                0,
                "127.0.0.1",
                () => {
                  resolve(httpServer);
                },
              );
          },
        );

      const address = server.address();

      if (
        !address ||
        typeof address === "string"
      ) {
        throw new Error(
          "Failed to resolve test server address",
        );
      }

      baseUrl =
        `http://127.0.0.1:${address.port}`;
    });

    afterAll(async () => {
      if (server) {
        await new Promise<void>(
          (resolve, reject) => {
            server.close((error) => {
              if (error) {
                reject(error);
                return;
              }

              resolve();
            });
          },
        );
      }

      if (organizationA || organizationB) {
        await db.query(
          `
            DELETE FROM knowledge_documents
            WHERE organization_id = ANY($1::uuid[])
          `,
          [[
            organizationA,
            organizationB,
          ].filter(Boolean)],
        );

        await db.query(
          `
            DELETE FROM knowledge_sources
            WHERE organization_id = ANY($1::uuid[])
          `,
          [[
            organizationA,
            organizationB,
          ].filter(Boolean)],
        );

        await db.query(
          `
            DELETE FROM knowledge_bases
            WHERE organization_id = ANY($1::uuid[])
          `,
          [[
            organizationA,
            organizationB,
          ].filter(Boolean)],
        );

        await db.query(
          `
            DELETE FROM organization_members
            WHERE organization_id = ANY($1::uuid[])
              AND user_id = $2
          `,
          [[
            organizationA,
            organizationB,
          ].filter(Boolean), userId],
        );

        await db.query(
          `
            DELETE FROM organizations
            WHERE id = ANY($1::uuid[])
          `,
          [[
            organizationA,
            organizationB,
          ].filter(Boolean)],
        );
      }
    });

    it(
      "creates a knowledge base through the authenticated HTTP API",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/knowledge/knowledge-bases`,
            {
              method: "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "Content-Type":
                  "application/json",
                "X-Organization-Id":
                  organizationA,
              },
              body: JSON.stringify({
                key:
                  `restaurant-api-${Date.now()}`,
                name:
                  "Restaurant API Knowledge",
                description:
                  "Created through the real authenticated API",
              }),
            },
          );

        expect(response.status).toBe(201);

        const body =
          await response.json();

        expect(
          body.knowledgeBase.organizationId,
        ).toBe(organizationA);

        knowledgeBaseA =
          body.knowledgeBase.id;
      },
    );

    it(
      "returns only the authenticated tenant's knowledge bases",
      async () => {
        const own =
          await fetch(
            `${baseUrl}/api/knowledge/knowledge-bases`,
            {
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationA,
              },
            },
          );

        expect(own.status).toBe(200);

        const ownBody =
          await own.json();

        expect(
          ownBody.knowledgeBases.some(
            (item: { id: string }) =>
              item.id === knowledgeBaseA,
          ),
        ).toBe(true);

        const other =
          await fetch(
            `${baseUrl}/api/knowledge/knowledge-bases`,
            {
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationB,
              },
            },
          );

        expect(other.status).toBe(200);

        const otherBody =
          await other.json();

        expect(
          otherBody.knowledgeBases.some(
            (item: { id: string }) =>
              item.id === knowledgeBaseA,
          ),
        ).toBe(false);
      },
    );

    it(
      "blocks another tenant from reading the knowledge base",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/knowledge/knowledge-bases/${knowledgeBaseA}`,
            {
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "X-Organization-Id":
                  organizationB,
              },
            },
          );

        expect(response.status).toBe(404);
      },
    );
  },
);
