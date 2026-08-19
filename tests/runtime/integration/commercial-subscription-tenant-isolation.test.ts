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
  createCommercialPrice,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
  getCommercialSubscription,
  getCurrentCommercialSubscription,
  transitionCommercialSubscriptionStatus,
} from "../../../src/control-plane/commercial/subscriptions/service";

describe(
  "Commercial subscription tenant isolation",
  () => {
    let organizationA: string;
    let organizationB: string;
    let planId: string;
    let subscriptionId: string;

    const startedAt =
      new Date(
        "2027-01-15T00:00:00.000Z"
      );

    beforeAll(async () => {
      await runPostgresMigrations();

      const organizations =
        await db.query(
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
            "Subscription Tenant A",
            `subscription-tenant-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Subscription Tenant B",
            `subscription-tenant-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationA =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-tenant-a"
            )
        ).id;

      organizationB =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-tenant-b"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `subscription-tenant-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Tenant Isolation Plan",
          visibility:
            "public",
        });

      planId =
        plan.id;

      const version =
        await createCommercialPlanVersion({
          planId,
          effectiveFrom:
            new Date(
              "2027-01-01T00:00:00.000Z"
            ),
          effectiveUntil:
            null,
        });

      await createCommercialPrice({
        planVersionId:
          version.id,
        currency:
          "PKR",
        billingInterval:
          "monthly",
        amountMinor:
          499900,
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

      const subscription =
        await createCommercialSubscription({
          organizationId:
            organizationA,
          planId,
          billingInterval:
            "monthly",
          startedAt,
        });

      subscriptionId =
        subscription.id;
    });

    afterAll(async () => {
      if (organizationA) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationA]
        );
      }

      if (organizationB) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationB]
        );
      }

      if (planId) {
        await db.query(
          `
            DELETE FROM commercial_prices
            WHERE plan_version_id IN (
              SELECT id
              FROM commercial_plan_versions
              WHERE plan_id = $1
            )
          `,
          [planId]
        );

        await db.query(
          `
            DELETE FROM commercial_plan_versions
            WHERE plan_id = $1
          `,
          [planId]
        );

        await db.query(
          `
            DELETE FROM commercial_plans
            WHERE id = $1
          `,
          [planId]
        );
      }
    });

    it(
      "does not allow another organization to read the subscription",
      async () => {
        const result =
          await getCommercialSubscription(
            organizationB,
            subscriptionId
          );

        expect(result).toBeNull();
      }
    );

    it(
      "does not allow another organization to transition the subscription",
      async () => {
        await expect(
          transitionCommercialSubscriptionStatus(
            organizationB,
            subscriptionId,
            "canceled"
          )
        ).rejects.toThrow(
          "Commercial subscription not found"
        );

        const current =
          await getCommercialSubscription(
            organizationA,
            subscriptionId
          );

        expect(
          current?.status
        ).toBe("active");
      }
    );

    it(
      "returns the current subscription only for its organization",
      async () => {
        const ownerCurrent =
          await getCurrentCommercialSubscription(
            organizationA
          );

        const foreignCurrent =
          await getCurrentCommercialSubscription(
            organizationB
          );

        expect(
          ownerCurrent?.id
        ).toBe(subscriptionId);

        expect(
          foreignCurrent
        ).toBeNull();
      }
    );
  }
);
