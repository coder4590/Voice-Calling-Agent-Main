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

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "voice-preview-api-test-user",
      email:
        "voice-preview-api-test@example.com",
      name:
        "Voice Preview API Test User",
    }),
  })
);

describe(
  "Voice Preview API",
  () => {
    let server: http.Server;
    let baseUrl: string;

    let organizationId: string;
    let otherOrganizationId: string;

    let agentId: string;
    let revisionId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      const user =
        await provisionUserFromKeycloak({
          keycloakSubject:
            "voice-preview-api-test-user",
          email:
            "voice-preview-api-test@example.com",
          fullName:
            "Voice Preview API Test User",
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
            "Voice Preview API Organization",
            `voice-preview-api-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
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

      const otherOrganizationResult =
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
            "Other Voice Preview Organization",
            `other-voice-preview-api-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      otherOrganizationId =
        otherOrganizationResult.rows[0].id;

      const agent =
        await createAgent({
          organizationId,
          agentTypeKey:
            "restaurant_order",
          agentTypeVersion: 1,
          name:
            "Voice Preview API Agent",
          configuration: {
            business_name:
              "Voice Preview Restaurant",
            language:
              "roman_urdu",
            voice:
              "Kore",
          },
        });

      agentId = agent.id;

      const voiceProfile =
        await createVoiceProfile({
          organizationId,
          name:
            "Voice Preview API Profile",
          language:
            "ur",
          locale:
            "ur-PK",
          dialect:
            "pakistani",
          script:
            "latin",
          normalization:
            "roman_urdu",
          voice:
            "Kore",
          style:
            "warm",
          speed:
            1,
        });

      const revision =
        await createAgentRevision(
          agent,
          null,
          voiceProfile
        );

      revisionId =
        revision.id;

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
      "creates a revision-bound voice preview",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/agents/${agentId}/voice-preview`,
            {
              method:
                "POST",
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
                  revisionId,
                  provider:
                    "gemini",
                }),
            }
          );

        expect(
          response.status
        ).toBe(201);

        const body =
          await response.json();

        expect(
          body.execution.organizationId
        ).toBe(
          organizationId
        );

        expect(
          body.execution.agentId
        ).toBe(
          agentId
        );

        expect(
          body.execution.revisionId
        ).toBe(
          revisionId
        );

        expect(
          body.execution.provider
        ).toBe(
          "gemini"
        );

        expect(
          body.execution.status
        ).toBe(
          "pending"
        );

        expect(
          body.execution.metadata
            ?.purpose
        ).toBe(
          "voice_preview"
        );
      }
    );

    it(
      "rejects a preview request from another organization",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/agents/${agentId}/voice-preview`,
            {
              method:
                "POST",
              headers: {
                Authorization:
                  `Bearer ${TEST_TOKEN}`,
                "Content-Type":
                  "application/json",
                "X-Organization-Id":
                  otherOrganizationId,
              },
              body:
                JSON.stringify({
                  revisionId,
                  provider:
                    "gemini",
                }),
            }
          );

        expect(
          response.status
        ).toBe(403);
      }
    );

    it(
      "rejects a request without revisionId",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/agents/${agentId}/voice-preview`,
            {
              method:
                "POST",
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
                  provider:
                    "gemini",
                }),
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

        expect(
          body.message
        ).toBe(
          "revisionId is required"
        );
      }
    );

    it(
      "requires authentication",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/agents/${agentId}/voice-preview`,
            {
              method:
                "POST",
              headers: {
                "Content-Type":
                  "application/json",
                "X-Organization-Id":
                  organizationId,
              },
              body:
                JSON.stringify({
                  revisionId,
                  provider:
                    "gemini",
                }),
            }
          );

        expect(
          response.status
        ).toBe(401);
      }
    );
  }
);
