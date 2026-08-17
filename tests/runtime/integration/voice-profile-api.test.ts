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

import {
  provisionUserFromKeycloak,
} from "../../../src/auth/user-identity";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "voice-profile-api-test-user",
      email:
        "voice-profile-api-test@example.com",
      name:
        "Voice Profile API Test User",
    }),
  })
);
async function createRoleOrganization(
  role:
    | "owner"
    | "admin"
    | "manager"
    | "agent_manager"
    | "viewer"
): Promise<string> {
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
      `Voice Profile Role ${timestamp}`,
      `voice-profile-role-${timestamp}-${random}`,
      "voice-ai",
    ]
  );

  const roleOrganizationId =
    result.rows[0].id;

  const userResult =
    await db.query(
      `
        SELECT id
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      [
        "voice-profile-api-test@example.com",
      ]
    );

  const testUserId =
    userResult.rows[0].id;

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
      roleOrganizationId,
      testUserId,
      role,
    ]
  );

  return roleOrganizationId;
}
describe(
  "Voice Profile API",
  () => {
    let server: http.Server;
    let baseUrl: string;

    let organizationId: string;
    let otherOrganizationId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      const user =
        await provisionUserFromKeycloak({
          keycloakSubject:
            "voice-profile-api-test-user",
          email:
            "voice-profile-api-test@example.com",
          fullName:
            "Voice Profile API Test User",
        });

      const organizationResult =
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
            "Voice Profile API Organization",
            `voice-profile-api-${Date.now()}`,
            "voice-ai",
          ]
        );

      organizationId =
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
    user.id,
    "owner",
  ]
);

      const otherResult =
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
            "Other Voice Profile Organization",
            `voice-profile-api-other-${Date.now()}`,
            "voice-ai",
          ]
        );

      otherOrganizationId =
        otherResult.rows[0].id;

      const app =
        express();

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
                () => {
                  resolve(
                    httpServer
                  );
                }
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
      if (server) {
        await new Promise<void>(
          (
            resolve,
            reject
          ) => {
            server.close(
              (error) => {
                if (error) {
                  reject(error);
                  return;
                }

                resolve();
              }
            );
          }
        );
      }

      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          organizationId,
          otherOrganizationId,
        ]
      );
    });

    it(
      "creates and reads an organization-scoped voice profile",
      async () => {
        const createResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles`,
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
              body:
                JSON.stringify({
                  name:
                    "API Roman Urdu Voice",
                  language: "ur",
                  locale: "ur-PK",
                  dialect:
                    "pakistani",
                  script: "latin",
                  normalization:
                    "roman_urdu",
                  voice: "Kore",
                  style: "warm",
                  speed: 1,
                }),
            }
          );

        expect(
          createResponse.status
        ).toBe(201);

        const created =
          await createResponse.json();

        expect(
          created.voiceProfile
            .organizationId
        ).toBe(
          organizationId
        );

        const profileId =
          created.voiceProfile.id;

        const readResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles/${profileId}`,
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
          readResponse.status
        ).toBe(200);

        const readBody =
          await readResponse.json();

        expect(
          readBody.voiceProfile.id
        ).toBe(profileId);

        expect(
          readBody.voiceProfile.language
        ).toBe("ur");
      }
    );

    it(
      "lists only the current organization's voice profiles",
      async () => {
        const createResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles`,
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
              body:
                JSON.stringify({
                  name:
                    "Organization Scoped Voice",
                  language: "en",
                  locale: "en-PK",
                  dialect:
                    "pakistani",
                  script: "latin",
                  normalization:
                    "none",
                  voice: "Kore",
                  speed: 1,
                }),
            }
          );

        expect(
          createResponse.status
        ).toBe(201);

        const ownListResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles`,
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
          ownListResponse.status
        ).toBe(200);

        const ownBody =
          await ownListResponse.json();

        expect(
          ownBody.voiceProfiles
        ).toBeInstanceOf(
          Array
        );

        expect(
          ownBody.voiceProfiles.length
        ).toBeGreaterThan(0);

        for (
          const profile
          of ownBody.voiceProfiles
        ) {
          expect(
            profile.organizationId
          ).toBe(
            organizationId
          );
        }
      }
    );

  it(
  "blocks viewers from creating voice profiles",
  async () => {
    const viewerOrganizationId =
      await createRoleOrganization(
        "viewer"
      );

    try {
      const response =
        await fetch(
          `${baseUrl}/api/voice-profiles`,
          {
            method: "POST",
            headers: {
              Authorization:
                `Bearer ${TEST_TOKEN}`,
              "Content-Type":
                "application/json",
              "X-Organization-Id":
                viewerOrganizationId,
            },
            body:
              JSON.stringify({
                name:
                  "Viewer Attempt",
                language: "ur",
                locale: "ur-PK",
                dialect:
                  "pakistani",
                script: "latin",
                normalization:
                  "roman_urdu",
                voice: "Kore",
                speed: 1,
              }),
          }
        );

      expect(
        response.status
      ).toBe(403);

      const body =
        await response.json();

      expect(
        body.error
      ).toBe("forbidden");

      expect(
        body.message
      ).toBe(
        "Insufficient organization role"
      );
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id = $1
        `,
        [viewerOrganizationId]
      );
    }
  }
);
    it(
      "prevents cross-tenant voice profile reads",
      async () => {
        const createResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles`,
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
              body:
                JSON.stringify({
                  name:
                    "Private Voice",
                  language: "ur",
                  locale: "ur-PK",
                  dialect:
                    "pakistani",
                  script: "latin",
                  normalization:
                    "roman_urdu",
                  voice: "Kore",
                  speed: 1,
                }),
            }
          );

        expect(
          createResponse.status
        ).toBe(201);

        const created =
          await createResponse.json();

        const profileId =
          created.voiceProfile.id;

        const otherResponse =
          await fetch(
            `${baseUrl}/api/voice-profiles/${profileId}`,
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
  otherResponse.status
).toBe(403);
      }
    );

    it(
      "requires authentication",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/voice-profiles`,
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
      }
    );
  }
);
