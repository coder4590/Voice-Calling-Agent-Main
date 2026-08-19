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

describe("Commercial subscription service", () => {
  let organizationId: string;
  let planId: string;
  let subscriptionId: string;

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
          "Subscription Service Test",
          `subscription-service-${Date.now()}-${Math.random()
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
          `subscription-service-plan-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
        name:
          "Subscription Service Plan",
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

    await createCommercialPrice({
      planVersionId:
        version.id,
      currency:
        "PKR",
      billingInterval:
        "yearly",
      amountMinor:
        4999000,
    });

    await transitionCommercialPlanStatus(
      planId,
      "active"
    );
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
          DELETE FROM commercial_plan_entitlements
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
          DELETE FROM commercial_plan_allowances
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

  it("creates a subscription from the active catalog", async () => {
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

    expect(
      subscription.organizationId
    ).toBe(
      organizationId
    );

    expect(
      subscription.planId
    ).toBe(planId);

    expect(
      subscription.status
    ).toBe("active");

    expect(
      subscription.billingInterval
    ).toBe("monthly");

    expect(
      subscription.currency
    ).toBe("PKR");

    expect(
      subscription.amountMinor
    ).toBe(499900);

    expect(
      subscription.catalogSnapshot
        .snapshotVersion
    ).toBe(1);

    expect(
      subscription.catalogSnapshot
        .planVersion.id
    ).toBe(
      subscription.planVersionId
    );

    expect(
      subscription.currentPeriodEnd.getTime()
    ).toBeGreaterThan(
      subscription.currentPeriodStart.getTime()
    );
  });

  it("retrieves the subscription and current subscription", async () => {
    const loaded =
      await getCommercialSubscription(
        organizationId,
        subscriptionId
      );

    expect(
      loaded?.id
    ).toBe(subscriptionId);

    const current =
      await getCurrentCommercialSubscription(
        organizationId
      );

    expect(
      current?.id
    ).toBe(subscriptionId);
  });

  it("transitions active to past_due and back to active", async () => {
    const pastDue =
      await transitionCommercialSubscriptionStatus(
        organizationId,
        subscriptionId,
        "past_due"
      );

    expect(
      pastDue.status
    ).toBe("past_due");

    const active =
      await transitionCommercialSubscriptionStatus(
        organizationId,
        subscriptionId,
        "active"
      );

    expect(
      active.status
    ).toBe("active");
  });

  it("rejects creation when an organization already has a current subscription", async () => {
    await expect(
      createCommercialSubscription({
        organizationId,
        planId,
        billingInterval:
          "yearly",
      })
    ).rejects.toThrow();
  });

  it("cancels the subscription and records cancellation time", async () => {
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

    const current =
      await getCurrentCommercialSubscription(
        organizationId
      );

    expect(current).toBeNull();
  });
});
