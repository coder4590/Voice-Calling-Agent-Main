import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";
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
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  assignTelephonyPhoneNumber,
  unassignTelephonyPhoneNumber,
} from "../../../src/control-plane/telephony/phone-number-service";
import {
  createTelephonyPhoneNumber,
  getTelephonyPhoneNumber,
  getTelephonyPhoneNumberByNumber,
  listTelephonyPhoneNumbers,
} from "../../../src/control-plane/telephony/phone-number-service";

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
        `Phone Number Org A ${timestamp}`,
        `phone-number-a-${timestamp}`,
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
        `Phone Number Org B ${timestamp}`,
        `phone-number-b-${timestamp}`,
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
        "Phone Routing Agent",
      configuration: {
        business_name:
          "Phone Routing Test",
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
  "Phone number service",
  () => {
    it(
      "creates a canonical organization-scoped phone number",
      async () => {
        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
                      provider:
  "sip",
            providerResourceId:
              "sip-resource-001",
            phoneNumber:
              "+923001112233",
            displayName:
              "Main Voice Line",
            countryCode:
              "+92",
          });

        expect(
          phone.id
        ).toBeTruthy();

        expect(
          phone.organizationId
        ).toBe(
          organizationA
        );

        expect(
          phone.provider
        ).toBe(
          "sip"
        );

        expect(
          phone.providerResourceId
        ).toBe(
          "sip-resource-001"
        );

        expect(
          phone.phoneNumber
        ).toBe(
          "+923001112233"
        );

        expect(
          phone.status
        ).toBe(
          "pending"
        );

        expect(
          phone.direction
        ).toBe(
          "bidirectional"
        );
      }
    );

    it(
      "reads only the phone number belonging to the organization",
      async () => {
        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "sip-read-001",
            phoneNumber:
              "+923002223344",
          });

        const own =
          await getTelephonyPhoneNumber(
            organizationA,
            phone.id
          );

        const foreign =
          await getTelephonyPhoneNumber(
            organizationB,
            phone.id
          );

        expect(
          own?.id
        ).toBe(
          phone.id
        );

        expect(
          foreign
        ).toBeNull();
      }
    );

    it(
      "lists only phone numbers belonging to the organization",
      async () => {
        const ownPhone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "sip-list-a",
            phoneNumber:
              "+923003334455",
          });

        await createTelephonyPhoneNumber({
          organizationId:
            organizationB,
          provider:
            "sip",
          providerResourceId:
            "sip-list-b",
          phoneNumber:
            "+923004445566",
        });

        const phones =
          await listTelephonyPhoneNumbers(
            organizationA
          );

        expect(
          phones
            .map(
              (phone) =>
                phone.id
            )
        ).toContain(
          ownPhone.id
        );

        expect(
          phones.every(
            (phone) =>
              phone.organizationId ===
              organizationA
          )
        ).toBe(true);
      }
    );

    it(
      "finds a phone number by canonical E.164 number",
      async () => {
        const phone =
          await createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "sip-lookup-001",
            phoneNumber:
              "+923005556677",
          });

        const result =
          await getTelephonyPhoneNumberByNumber(
            organizationA,
            "+923005556677"
          );

        expect(
          result?.id
        ).toBe(
          phone.id
        );
      }
    );

    it(
      "rejects invalid phone-number format",
      async () => {
        await expect(
          createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "sip-invalid-001",
            phoneNumber:
              "03001234567",
          })
        ).rejects.toThrow(
          "Phone number must use international E.164 format"
        );
      }
    );

    it(
      "rejects an empty provider",
      async () => {
        await expect(
          createTelephonyPhoneNumber({
            organizationId:
              organizationA,
provider:
  "   " as any,
            providerResourceId:
              "provider-empty",
            phoneNumber:
              "+923006667788",
          })
        ).rejects.toThrow(
          "Phone number provider is required"
        );
      }
    );

    it(
      "rejects an empty provider resource ID",
      async () => {
        await expect(
          createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "   ",
            phoneNumber:
              "+923007778899",
          })
        ).rejects.toThrow(
          "Phone number provider resource ID is required"
        );
      }
    );
it(
  "assigns a phone number only to an active deployment in the same organization",
  async () => {
    const phone =
      await createTelephonyPhoneNumber({
        organizationId:
          organizationA,
        provider:
          "sip",
        providerResourceId:
          "sip-assignment-001",
        phoneNumber:
          "+923009991111",
      });

    const deployment =
      await createActiveDeployment(
        organizationA
      );

    const assigned =
      await assignTelephonyPhoneNumber(
        organizationA,
        phone.id,
        deployment.id
      );

    expect(
      assigned?.assignedDeploymentId
    ).toBe(
      deployment.id
    );

    expect(
      assigned?.organizationId
    ).toBe(
      organizationA
    );
  }
);

it(
  "rejects assignment to a deployment from another organization",
  async () => {
    const phone =
      await createTelephonyPhoneNumber({
        organizationId:
          organizationA,
        provider:
          "sip",
        providerResourceId:
          "sip-assignment-foreign-001",
        phoneNumber:
          "+923009992222",
      });

    const deployment =
      await createActiveDeployment(
        organizationB
      );

    await expect(
      assignTelephonyPhoneNumber(
        organizationA,
        phone.id,
        deployment.id
      )
    ).rejects.toThrow(
      "Deployment not found"
    );
  }
);

it(
  "rejects assignment to a non-active deployment",
  async () => {
    const phone =
      await createTelephonyPhoneNumber({
        organizationId:
          organizationA,
        provider:
          "sip",
        providerResourceId:
          "sip-assignment-pending-001",
        phoneNumber:
          "+923009993333",
      });

    const agent =
      await createAgent({
        organizationId:
          organizationA,
        agentTypeKey:
          "restaurant_order",
        agentTypeVersion: 1,
        name:
          "Pending Routing Agent",
        configuration: {
          business_name:
            "Pending Routing Test",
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

    await expect(
      assignTelephonyPhoneNumber(
        organizationA,
        phone.id,
        deployment.id
      )
    ).rejects.toThrow(
      "Only an active deployment can receive a phone number"
    );
  }
);

it(
  "unassigns a phone number from its deployment",
  async () => {
    const phone =
      await createTelephonyPhoneNumber({
        organizationId:
          organizationA,
        provider:
          "sip",
        providerResourceId:
          "sip-assignment-unassign-001",
        phoneNumber:
          "+923009994444",
      });

    const deployment =
      await createActiveDeployment(
        organizationA
      );

    await assignTelephonyPhoneNumber(
      organizationA,
      phone.id,
      deployment.id
    );

    const unassigned =
      await unassignTelephonyPhoneNumber(
        organizationA,
        phone.id
      );

    expect(
      unassigned?.assignedDeploymentId
    ).toBeNull();
  }
);
    it(
      "rejects invalid country codes",
      async () => {
        await expect(
          createTelephonyPhoneNumber({
            organizationId:
              organizationA,
            provider:
              "sip",
            providerResourceId:
              "sip-country-invalid",
            phoneNumber:
              "+923008889900",
            countryCode:
              "92",
          })
        ).rejects.toThrow(
          "Phone country code must use international format such as +92"
        );
      }
    );
  }
);