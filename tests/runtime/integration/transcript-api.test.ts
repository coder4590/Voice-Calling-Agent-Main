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
import {
  runPostgresMigrations,
} from "../../../src/db/postgres/migrator";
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
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

import {
  createCall,
} from "../../../src/control-plane/calls/service";

import {
  createTranscript,
  appendTranscriptTurn,
} from "../../../src/control-plane/transcripts/service";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "transcript-api-test-user",
      email:
        "transcript-api-test@example.com",
      name:
        "Transcript API Test User",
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
        "transcript-api-test-user",
      email:
        "transcript-api-test@example.com",
      fullName:
        "Transcript API Test User",
    });

  testUserId = user.id;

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
  namePrefix: string
): Promise<string> {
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
        `${namePrefix} ${timestamp}`,
        `${namePrefix
          .toLowerCase()
          .replace(/\s+/g, "-")
        }-${timestamp}-${random}`,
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
        "Transcript API Agent",
      configuration: {
        business_name:
          "Transcript API Restaurant",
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

function authHeaders(
  organizationId: string
) {
  return {
    Authorization:
      `Bearer ${TEST_TOKEN}`,
    "x-organization-id":
      organizationId,
  };
}

describe(
  "Transcript API",
  () => {
    it(
      "returns a transcript and ordered turns for the owning organization",
      async () => {
        const organizationId =
          await createOrganization(
            "Transcript API Owner"
          );

        try {
          const call =
            await createCanonicalCall(
              organizationId
            );

          const transcript =
            await createTranscript(
              organizationId,
              call.id
            );

          await appendTranscriptTurn({
            organizationId,
            transcriptId:
              transcript.id,
            sequenceNumber: 1,
            speakerRole:
              "customer",
            speakerIdentity:
              "CUSTOMER",
            text:
              "Assalam-o-Alaikum",
          });

          await appendTranscriptTurn({
            organizationId,
            transcriptId:
              transcript.id,
            sequenceNumber: 2,
            speakerRole:
              "agent",
            speakerIdentity:
              "FATIMA",
            text:
              "Wa Alaikum Assalam",
          });

          const transcriptResponse =
            await fetch(
              `${baseUrl}/api/calls/${call.id}/transcript`,
              {
                headers:
                  authHeaders(
                    organizationId
                  ),
              }
            );

          expect(
            transcriptResponse.status
          ).toBe(200);

          const transcriptBody =
            await transcriptResponse.json();

          expect(
            transcriptBody.transcript.id
          ).toBe(transcript.id);

          expect(
            transcriptBody.transcript.callId
          ).toBe(call.id);

          const turnsResponse =
            await fetch(
              `${baseUrl}/api/calls/${call.id}/transcript/turns`,
              {
                headers:
                  authHeaders(
                    organizationId
                  ),
              }
            );

          expect(
            turnsResponse.status
          ).toBe(200);

          const turnsBody =
            await turnsResponse.json();

          expect(
            turnsBody.transcriptId
          ).toBe(transcript.id);

          expect(
            turnsBody.turns
          ).toHaveLength(2);

          expect(
            turnsBody.turns.map(
              (turn: {
                sequenceNumber: number;
              }) =>
                turn.sequenceNumber
            )
          ).toEqual([1, 2]);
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
      "does not expose a foreign organization's transcript",
      async () => {
        const ownerOrganizationId =
          await createOrganization(
            "Transcript API Owner"
          );

        const foreignOrganizationId =
          await createOrganization(
            "Transcript API Foreign"
          );

        try {
          const call =
            await createCanonicalCall(
              ownerOrganizationId
            );

          await createTranscript(
            ownerOrganizationId,
            call.id
          );

          const response =
            await fetch(
              `${baseUrl}/api/calls/${call.id}/transcript`,
              {
                headers:
                  authHeaders(
                    foreignOrganizationId
                  ),
              }
            );

          expect(
            response.status
          ).toBe(404);

          const body =
            await response.json();

          expect(
            body.error
          ).toBe("not_found");
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id IN ($1, $2)
            `,
            [
              ownerOrganizationId,
              foreignOrganizationId,
            ]
          );
        }
      }
    );

    it(
      "returns 404 when no transcript exists",
      async () => {
        const organizationId =
          await createOrganization(
            "Transcript API Missing"
          );

        try {
          const call =
            await createCanonicalCall(
              organizationId
            );

          const response =
            await fetch(
              `${baseUrl}/api/calls/${call.id}/transcript`,
              {
                headers:
                  authHeaders(
                    organizationId
                  ),
              }
            );

          expect(
            response.status
          ).toBe(404);

          const body =
            await response.json();

          expect(
            body.error
          ).toBe("not_found");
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

describe("Transcript API validation", () => {
  it("rejects a malformed call ID", async () => {
    const organizationId =
      await createOrganization(
        "Transcript API Invalid"
      );

    try {
      const response =
        await fetch(
          `${baseUrl}/api/calls/not-a-uuid/transcript`,
          {
            headers:
              authHeaders(
                organizationId
              ),
          }
        );

      expect(response.status).toBe(400);

      const body =
        await response.json();

      expect(body.error).toBe(
        "invalid_request"
      );
      expect(body.message).toBe(
        "Invalid call ID"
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
  });

  it("rejects a malformed call ID for transcript turns", async () => {
    const organizationId =
      await createOrganization(
        "Transcript API Invalid Turns"
      );

    try {
      const response =
        await fetch(
          `${baseUrl}/api/calls/not-a-uuid/transcript/turns`,
          {
            headers:
              authHeaders(
                organizationId
              ),
          }
        );

      expect(response.status).toBe(400);

      const body =
        await response.json();

      expect(body.error).toBe(
        "invalid_request"
      );
      expect(body.message).toBe(
        "Invalid call ID"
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
  });
});
