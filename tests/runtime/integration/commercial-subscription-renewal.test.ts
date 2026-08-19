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
  renewCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  getCurrentCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

describe(
  "Commercial subscription renewal",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;

    const startedAt =
      new Date(
        "2027-01-15T00:00:00.000Z"
      );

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
            "Subscription Renewal Test",
            `subscription-renewal-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationId =
        organization.rows[0].id;

      const plan =
        await createCommercialPlan({
          key:
            `subscription-renewal-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Subscription Renewal Plan",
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
          organizationId,
          planId,
          billingInterval:
            "monthly",
          startedAt,
        });

      subscriptionId =
        subscription.id;
    });

    afterAll(async () => {
      if (organizationId) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationId]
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
      "advances one billing period without creating a new subscription",
      async () => {
        const before =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        if (!before) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const originalSnapshot =
          JSON.stringify(
            before.catalogSnapshot
          );

        const renewal =
          await renewCommercialSubscription(
            organizationId,
            subscriptionId,
            new Date(
              "2027-02-15T00:00:01.000Z"
            )
          );

        expect(
          renewal.id
        ).toBe(subscriptionId);

        expect(
          renewal.currentPeriodStart.toISOString()
        ).toBe(
          "2027-02-15T00:00:00.000Z"
        );

        expect(
          renewal.currentPeriodEnd.toISOString()
        ).toBe(
          "2027-03-15T00:00:00.000Z"
        );

        expect(
          renewal.catalogSnapshot
        ).toEqual(
          JSON.parse(
            originalSnapshot
          )
        );

        expect(
          renewal.amountMinor
        ).toBe(
          before.amountMinor
        );

        expect(
          renewal.planVersionId
        ).toBe(
          before.planVersionId
        );
      }
    );

    it(
      "does not allow renewal before the period ends",
      async () => {
        const subscription =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        if (!subscription) {
          throw new Error(
            "Subscription was not created"
          );
        }

        await expect(
          renewCommercialSubscription(
            organizationId,
            subscriptionId,
            new Date(
              "2027-03-01T00:00:00.000Z"
            )
          )
        ).rejects.toThrow(
          "cannot renew before the current period ends"
        );
      }
    );
  }
);
