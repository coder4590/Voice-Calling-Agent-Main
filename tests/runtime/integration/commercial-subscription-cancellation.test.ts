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
  renewCommercialSubscription,
  transitionCommercialSubscriptionStatus,
} from "../../../src/control-plane/commercial/subscriptions/service";

describe(
  "Commercial subscription cancellation semantics",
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
            "Subscription Cancellation Test",
            `subscription-cancellation-${Date.now()}-${Math.random()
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
            `subscription-cancellation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Subscription Cancellation Plan",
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
      "records cancellation without changing the billing period",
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

        const canceled =
          await transitionCommercialSubscriptionStatus(
            organizationId,
            subscriptionId,
            "canceled"
          );

        expect(
          canceled.status
        ).toBe("canceled");

        expect(
          canceled.canceledAt
        ).not.toBeNull();

        expect(
          canceled.currentPeriodStart.toISOString()
        ).toBe(
          before.currentPeriodStart.toISOString()
        );

        expect(
          canceled.currentPeriodEnd.toISOString()
        ).toBe(
          before.currentPeriodEnd.toISOString()
        );

        expect(
          canceled.planVersionId
        ).toBe(
          before.planVersionId
        );

        expect(
          canceled.amountMinor
        ).toBe(
          before.amountMinor
        );

        expect(
          canceled.catalogSnapshot
        ).toEqual(
          before.catalogSnapshot
        );
      }
    );

    it(
      "removes the canceled subscription from current-subscription lookup",
      async () => {
        const current =
          await getCurrentCommercialSubscription(
            organizationId
          );

        expect(current).toBeNull();
      }
    );

    it(
      "does not allow a canceled subscription to renew",
      async () => {
        await expect(
          renewCommercialSubscription(
            organizationId,
            subscriptionId,
            new Date(
              "2027-02-15T00:00:01.000Z"
            )
          )
        ).rejects.toThrow(
          "cannot renew from status: canceled"
        );
      }
    );

    it(
      "does not allow cancellation to be reversed",
      async () => {
        await expect(
          transitionCommercialSubscriptionStatus(
            organizationId,
            subscriptionId,
            "active"
          )
        ).rejects.toThrow(
          "Invalid commercial subscription status transition"
        );
      }
    );
  }
);
