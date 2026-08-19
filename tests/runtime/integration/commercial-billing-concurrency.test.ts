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

describe("Commercial billing concurrency", () => {
  let organizationId: string;
  let planId: string;
  let subscriptionId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const organization = await db.query(
      `
        INSERT INTO organizations (
          name,
          slug,
          industry
        )
        VALUES ($1, $2, $3)
        RETURNING id
      `,
      [
        "Commercial Billing Concurrency",
        `commercial-billing-concurrency-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
        "voice-ai",
      ]
    );

    organizationId = organization.rows[0].id;

    const plan = await createCommercialPlan({
      key:
        `commercial-billing-concurrency-plan-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`,
      name:
        "Commercial Billing Concurrency Plan",
      visibility:
        "public",
    });

    planId = plan.id;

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
        startedAt:
          new Date(
            "2027-01-15T00:00:00.000Z"
          ),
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
    "serializes concurrent renewal attempts",
    async () => {
      const asOf =
        new Date(
          "2027-02-15T00:00:01.000Z"
        );

      const results =
        await Promise.allSettled([
          renewCommercialSubscription(
            organizationId,
            subscriptionId,
            asOf
          ),
          renewCommercialSubscription(
            organizationId,
            subscriptionId,
            asOf
          ),
        ]);

      const fulfilled =
        results.filter(
          (result) =>
            result.status ===
            "fulfilled"
        );

      const rejected =
        results.filter(
          (result) =>
            result.status ===
            "rejected"
        );

      expect(
        fulfilled
      ).toHaveLength(1);

      expect(
        rejected
      ).toHaveLength(1);

      const current =
        await getCommercialSubscription(
          organizationId,
          subscriptionId
        );

      expect(
        current
      ).not.toBeNull();

      expect(
        current?.currentPeriodStart
          .toISOString()
      ).toBe(
        "2027-02-15T00:00:00.000Z"
      );

      expect(
        current?.currentPeriodEnd
          .toISOString()
      ).toBe(
        "2027-03-15T00:00:00.000Z"
      );

      const periods =
        await db.query(
          `
            SELECT
              status,
              period_start,
              period_end
            FROM commercial_billing_periods
            WHERE organization_id = $1
              AND subscription_id = $2
            ORDER BY
              period_start ASC
          `,
          [
            organizationId,
            subscriptionId,
          ]
        );

      expect(
        periods.rows
      ).toHaveLength(2);

      expect(
        periods.rows[0].status
      ).toBe("finalized");

      expect(
        periods.rows[1].status
      ).toBe("open");

      expect(
        periods.rows[1]
          .period_start
          .toISOString()
      ).toBe(
        "2027-02-15T00:00:00.000Z"
      );

      expect(
        periods.rows[1]
          .period_end
          .toISOString()
      ).toBe(
        "2027-03-15T00:00:00.000Z"
      );
    }
  );
});
