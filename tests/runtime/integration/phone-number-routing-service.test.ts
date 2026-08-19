import {
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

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
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

import {
  createTelephonyPhoneNumber,
  assignTelephonyPhoneNumber,
} from "../../../src/control-plane/telephony/phone-number-service";

import {
  resolveInboundPhoneRoute,
} from "../../../src/control-plane/telephony/routing-service";

let organizationA: string;
let organizationB: string;

beforeAll(async () => {
  await runPostgresMigrations();

  const timestamp =
    Date.now();

  const organizationAResult =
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
        `Routing Organization A ${timestamp}`,
        `routing-a-${timestamp}`,
        "voice-ai",
      ]
    );

  organizationA =
    organizationAResult.rows[0].id;

  const organizationBResult =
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
        `Routing Organization B ${timestamp}`,
        `routing-b-${timestamp}`,
        "voice-ai",
      ]
    );

  organizationB =
    organizationBResult.rows[0].id;
});

afterAll(async () => {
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
});

async function createActiveDeployment(
  organizationId: string
) {
  const agent =
    await createAgent({
      organizationId,
      agentTypeKey:
        "restaurant_order",
      agentTypeVersion: 1,
      name:
        "Routing Test Agent",
      configuration: {
        business_name:
          "Routing Test",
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

  await deployAgent(
    organizationId,
    deployment.id
  );

  return deployment;
}

describe(
  "Phone number routing service",
  () => {
    it(
      "resolves an active phone number to its assigned deployment",
      async () => {
        const deployment =
          await createActiveDeployment(
            organizationA
          );

        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "routing-001",
            phoneNumber:
              "+923001111111",
            status:
              "active",
          });

        await assignTelephonyPhoneNumber(
          organizationA,
          phone.id,
          deployment.id
        );

        const route =
          await resolveInboundPhoneRoute(
            organizationA,
            "+923001111111"
          );

        expect(
          route.phoneNumberId
        ).toBe(
          phone.id
        );

        expect(
          route.organizationId
        ).toBe(
          organizationA
        );

        expect(
          route.deploymentId
        ).toBe(
          deployment.id
        );
      }
    );

    it(
      "rejects a phone number that does not exist",
      async () => {
        await expect(
          resolveInboundPhoneRoute(
            organizationA,
            "+923002222222"
          )
        ).rejects.toThrow(
          "Phone number not found"
        );
      }
    );

    it(
      "rejects an inactive phone number",
      async () => {
        const deployment =
          await createActiveDeployment(
            organizationA
          );

        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "routing-inactive-001",
            phoneNumber:
              "+923003333333",
            status:
              "inactive",
          });

        await assignTelephonyPhoneNumber(
          organizationA,
          phone.id,
          deployment.id
        );

        await expect(
          resolveInboundPhoneRoute(
            organizationA,
            phone.phoneNumber
          )
        ).rejects.toThrow(
          "Phone number is not active"
        );
      }
    );

    it(
      "rejects a phone number with no deployment",
      async () => {
        await createTelephonyPhoneNumber({
          organizationId:
            organizationA,
          provider:
            "sip",
          providerResourceId:
            "routing-unassigned-001",
          phoneNumber:
            "+923004444444",
          status:
            "active",
        });

        await expect(
          resolveInboundPhoneRoute(
            organizationA,
            "+923004444444"
          )
        ).rejects.toThrow(
          "Phone number has no assigned deployment"
        );
      }
    );

    it(
      "does not allow another organization to resolve the phone number",
      async () => {
        const deployment =
          await createActiveDeployment(
            organizationA
          );

        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "routing-isolation-001",
            phoneNumber:
              "+923005555555",
            status:
              "active",
          });

        await assignTelephonyPhoneNumber(
          organizationA,
          phone.id,
          deployment.id
        );

        await expect(
          resolveInboundPhoneRoute(
            organizationB,
            phone.phoneNumber
          )
        ).rejects.toThrow(
          "Phone number not found"
        );
      }
    );

    it(
      "rejects a phone number assigned to a stopped deployment",
      async () => {
        const deployment =
          await createActiveDeployment(
            organizationA
          );

        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "routing-stopped-001",
            phoneNumber:
              "+923006666666",
            status:
              "active",
          });

        await assignTelephonyPhoneNumber(
          organizationA,
          phone.id,
          deployment.id
        );

        await db.query(
          `
            UPDATE agent_deployments
            SET
              status = 'stopped',
              stopped_at = NOW()
            WHERE id = $1
          `,
          [deployment.id]
        );

        await expect(
          resolveInboundPhoneRoute(
            organizationA,
            phone.phoneNumber
          )
        ).rejects.toThrow(
          "Assigned deployment is not active"
        );
      }
    );
  }
);