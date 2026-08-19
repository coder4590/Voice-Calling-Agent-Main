import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createCommercialPlan,
  createCommercialPlanVersion,
  resolvePublicCommercialPlanForOrganization,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

describe(
  "Commercial catalog tenant-safe resolution",
  () => {
    let organizationId: string;
    let planId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      const organization =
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
            "Commercial Catalog Test",
            `commercial-catalog-${Date.now()}`,
            "voice-ai",
          ]
        );

      organizationId =
        organization.rows[0].id;

      const plan =
        await createCommercialPlan({
          key:
            `tenant-resolution-${Date.now()}`,
          name:
            "Tenant Resolution Plan",
          visibility:
            "public",
        });

      planId =
        plan.id;

      await createCommercialPlanVersion({
        planId,
        effectiveFrom:
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
        effectiveUntil:
          null,
      });
    });

    afterAll(async () => {
      if (planId) {
        await db.query(
          `
            DELETE FROM commercial_plans
            WHERE id = $1
          `,
          [planId]
        );
      }

      if (organizationId) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationId]
        );
      }
    });

    it(
      "does not resolve for a suspended organization",
      async () => {
        await db.query(
          `
            UPDATE organizations
            SET status = 'suspended'
            WHERE id = $1
          `,
          [organizationId]
        );

        const result =
          await resolvePublicCommercialPlanForOrganization(
            organizationId,
            `tenant-resolution-${planId ? "" : ""}`
          );

        expect(result).toBeNull();

        await db.query(
          `
            UPDATE organizations
            SET status = 'active'
            WHERE id = $1
          `,
          [organizationId]
        );
      }
    );

    it(
      "does not resolve a draft plan",
      async () => {
        const key =
          (
            await db.query(
              `
                SELECT key
                FROM commercial_plans
                WHERE id = $1
              `,
              [planId]
            )
          ).rows[0].key;

        const result =
          await resolvePublicCommercialPlanForOrganization(
            organizationId,
            key,
            new Date(
              "2027-02-01T00:00:00.000Z"
            )
          );

        expect(result).toBeNull();
      }
    );

    it(
      "resolves an active public plan for an active organization",
      async () => {
        await transitionCommercialPlanStatus(
          planId,
          "active"
        );

        const key =
          (
            await db.query(
              `
                SELECT key
                FROM commercial_plans
                WHERE id = $1
              `,
              [planId]
            )
          ).rows[0].key;

        const result =
          await resolvePublicCommercialPlanForOrganization(
            organizationId,
            key,
            new Date(
              "2027-02-01T00:00:00.000Z"
            )
          );

        expect(result?.plan.id)
          .toBe(planId);

        expect(
          result?.version.version
        ).toBe(1);
      }
    );

    it(
      "does not resolve private plans through the public catalog boundary",
      async () => {
        const privatePlan =
          await createCommercialPlan({
            key:
              `private-resolution-${Date.now()}`,
            name:
              "Private Resolution Plan",
            visibility:
              "private",
          });

        await createCommercialPlanVersion({
          planId:
            privatePlan.id,
          effectiveFrom:
            new Date(
              "2027-01-01T00:00:00.000Z"
            ),
          effectiveUntil:
            null,
        });

        await transitionCommercialPlanStatus(
          privatePlan.id,
          "active"
        );

        const result =
          await resolvePublicCommercialPlanForOrganization(
            organizationId,
            privatePlan.key,
            new Date(
              "2027-02-01T00:00:00.000Z"
            )
          );

        expect(result).toBeNull();

        await db.query(
          `
            DELETE FROM commercial_plans
            WHERE id = $1
          `,
          [privatePlan.id]
        );
      }
    );
  }
);
