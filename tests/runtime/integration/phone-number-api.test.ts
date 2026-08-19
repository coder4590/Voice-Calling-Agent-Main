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
  createTelephonyPhoneNumber,
} from "../../../src/control-plane/telephony/phone-number-service";

const TEST_TOKEN =
  "test-access-token";

vi.mock(
  "../../../src/auth/keycloak/verifier",
  () => ({
    verifyKeycloakToken: async () => ({
      sub:
        "phone-number-api-test-user",
      email:
        "phone-number-api-test@example.com",
      name:
        "Phone Number API Test User",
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
        "phone-number-api-test-user",
      email:
        "phone-number-api-test@example.com",
      fullName:
        "Phone Number API Test User",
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

  await db.query(
    `
      DELETE FROM users
      WHERE id = $1
    `,
    [testUserId]
  );
});

async function createOrganization(
  role = "admin"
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
        `Phone Number API Organization ${timestamp}`,
        `phone-number-api-${timestamp}-${random}`,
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
      role,
    ]
  );

  return organizationId;
}

function authHeaders(
  organizationId: string
) {
  return {
    Authorization:
      `Bearer ${TEST_TOKEN}`,
    "Content-Type":
      "application/json",
    "X-Organization-Id":
      organizationId,
  };
}

function uniquePhoneNumber(
  offset = 0
): string {
  const value =
    Date.now() + offset;

  return `+9230${String(value)
    .slice(-9)}`;
}

describe(
  "Phone number API",
  () => {
    it(
      "creates and reads a phone number for the organization",
      async () => {
        const organizationId =
          await createOrganization();

        const phoneNumber =
          uniquePhoneNumber();

        const createResponse =
          await fetch(
            `${baseUrl}/api/phone-numbers`,
            {
              method: "POST",
              headers:
                authHeaders(
                  organizationId
                ),
              body: JSON.stringify({
                provider:
                  "sip",
                providerResourceId:
                  `api-resource-${Date.now()}`,
                phoneNumber,
                displayName:
                  "API Main Line",
                countryCode:
                  "+92",
                status:
                  "active",
              }),
            }
          );

        expect(
          createResponse.status
        ).toBe(201);

        const createBody =
          await createResponse.json();

        expect(
          createBody.phoneNumber
            .organizationId
        ).toBe(
          organizationId
        );

        const phoneNumberId =
          createBody.phoneNumber.id;

        const readResponse =
          await fetch(
            `${baseUrl}/api/phone-numbers/${phoneNumberId}`,
            {
              headers:
                authHeaders(
                  organizationId
                ),
            }
          );

        expect(
          readResponse.status
        ).toBe(200);

        const readBody =
          await readResponse.json();

        expect(
          readBody.phoneNumber.id
        ).toBe(
          phoneNumberId
        );

        expect(
          readBody.phoneNumber.organizationId
        ).toBe(
          organizationId
        );

        expect(
          readBody.phoneNumber.phoneNumber
        ).toBe(
          phoneNumber
        );
      }
    );

    it(
      "lists only phone numbers belonging to the organization",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        const phoneA =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              `api-list-a-${Date.now()}`,
            phoneNumber:
              uniquePhoneNumber(
                1
              ),
            status:
              "active",
          });

        const phoneB =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationB,
            provider:
              "sip",
            providerResourceId:
              `api-list-b-${Date.now()}`,
            phoneNumber:
              uniquePhoneNumber(
                2
              ),
            status:
              "active",
          });

        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers`,
            {
              headers:
                authHeaders(
                  organizationB
                ),
            }
          );

        expect(
          response.status
        ).toBe(200);

        const body =
          await response.json();

        const ids =
          body.phoneNumbers.map(
            (phone: {
              id: string;
            }) =>
              phone.id
          );

        expect(
          ids
        ).toContain(
          phoneB.id
        );

        expect(
          ids
        ).not.toContain(
          phoneA.id
        );

        expect(
          body.phoneNumbers.every(
            (phone: {
              organizationId:
                string;
            }) =>
              phone.organizationId ===
              organizationB
          )
        ).toBe(true);
      }
    );

    it(
      "rejects unauthenticated phone-number reads",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers`
          );

        expect(
          response.status
        ).toBe(401);
      }
    );

    it(
      "rejects phone-number access without organization context",
      async () => {
        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers`,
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
      }
    );

    it(
      "rejects invalid provider values",
      async () => {
        const organizationId =
          await createOrganization();

        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers`,
            {
              method: "POST",
              headers:
                authHeaders(
                  organizationId
                ),
              body: JSON.stringify({
                provider:
                  "invalid-provider",
                providerResourceId:
                  `invalid-provider-resource-${Date.now()}`,
                phoneNumber:
                  uniquePhoneNumber(
                    3
                  ),
              }),
            }
          );

        expect(
          response.status
        ).toBe(400);
      }
    );

    it(
      "rejects invalid phone-number values",
      async () => {
        const organizationId =
          await createOrganization();

        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers`,
            {
              method: "POST",
              headers:
                authHeaders(
                  organizationId
                ),
              body: JSON.stringify({
                provider:
                  "sip",
                providerResourceId:
                  `invalid-phone-resource-${Date.now()}`,
                phoneNumber:
                  "03001234567",
              }),
            }
          );

        expect(
          response.status
        ).toBe(400);
      }
    );

    it(
      "does not allow a foreign organization to read a phone number",
      async () => {
        const organizationA =
          await createOrganization();

        const organizationB =
          await createOrganization();

        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              `api-foreign-${Date.now()}`,
            phoneNumber:
              uniquePhoneNumber(
                4
              ),
            status:
              "active",
          });

        const response =
          await fetch(
            `${baseUrl}/api/phone-numbers/${phone.id}`,
            {
              headers:
                authHeaders(
                  organizationB
                ),
            }
          );

        expect(
          response.status
        ).toBe(404);
      }
    );
  }
);
