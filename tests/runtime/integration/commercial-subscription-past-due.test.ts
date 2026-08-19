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
  transitionCommercialSubscriptionStatus,
} from "../../../src/control-plane/commercial/subscriptions/service";

describe(
  "Commercial subscription past-due recovery",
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
            "Subscription Past Due Test",
            `subscription-past-due-${Date.now()}-${Math.random()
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
            `subscription-past-due-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Subscription Past Due Plan",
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
      "moves active to past_due and preserves purchased commercial state",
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

        const pastDue =
          await transitionCommercialSubscriptionStatus(
            organizationId,
            subscriptionId,
            "past_due"
          );

        expect(
          pastDue.status
        ).toBe("past_due");

        expect(
          pastDue.id
        ).toBe(before.id);

        expect(
          pastDue.planVersionId
        ).toBe(
          before.planVersionId
        );

        expect(
          pastDue.amountMinor
        ).toBe(
          before.amountMinor
        );

        expect(
          pastDue.currency
        ).toBe(
          before.currency
        );

        expect(
          pastDue.catalogSnapshot
        ).toEqual(
          before.catalogSnapshot
        );
      }
    );

    it(
      "does not allow a past_due subscription to renew",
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
          "cannot renew from status: past_due"
        );
      }
    );

    it(
      "recovers past_due to active without changing purchased terms",
      async () => {
        const beforeRecovery =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        if (!beforeRecovery) {
          throw new Error(
            "Subscription was not created"
          );
        }

        const recovered =
          await transitionCommercialSubscriptionStatus(
            organizationId,
            subscriptionId,
            "active"
          );

        expect(
          recovered.status
        ).toBe("active");

        expect(
          recovered.id
        ).toBe(
          beforeRecovery.id
        );

        expect(
          recovered.planVersionId
        ).toBe(
          beforeRecovery.planVersionId
        );

        expect(
          recovered.amountMinor
        ).toBe(
          beforeRecovery.amountMinor
        );

        expect(
          recovered.currency
        ).toBe(
          beforeRecovery.currency
        );

        expect(
          recovered.catalogSnapshot
        ).toEqual(
          beforeRecovery.catalogSnapshot
        );
      }
    );

    it(
      "allows past_due to become canceled",
      async () => {
        await transitionCommercialSubscriptionStatus(
          organizationId,
          subscriptionId,
          "past_due"
        );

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
          canceled.planVersionId
        ).toBe(
          canceled.catalogSnapshot
            .planVersion.id
        );
      }
    );
  }
);
