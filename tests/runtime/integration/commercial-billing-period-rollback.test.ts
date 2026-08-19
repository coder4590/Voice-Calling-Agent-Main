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
  renewCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  getCurrentCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

describe(
  "Commercial billing period transaction rollback",
  () => {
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
            VALUES ($1, $2, $3)
            RETURNING id
          `,
          [
            "Billing Rollback Test",
            `billing-rollback-${Date.now()}-${Math.random()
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
            `billing-rollback-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Billing Rollback Plan",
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

      await db.query(
        `
          INSERT INTO commercial_billing_periods (
            organization_id,
            subscription_id,
            plan_id,
            plan_version_id,
            period_start,
            period_end,
            billing_interval,
            currency,
            amount_minor,
            catalog_snapshot,
            status,
            finalized_at
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            '2027-02-15T00:00:00.000Z',
            '2027-03-15T00:00:00.000Z',
            'monthly',
            'PKR',
            499900,
            $5,
            'finalized',
            '2027-03-15T00:00:00.000Z'
          )
        `,
        [
          organizationId,
          subscriptionId,
          planId,
          version.id,
          JSON.stringify(
            subscription.catalogSnapshot
          ),
        ]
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
      "rolls back subscription and ledger changes when next-period creation fails",
      async () => {
        const before =
          await db.query(
            `
              SELECT
                current_period_start,
                current_period_end
              FROM commercial_subscriptions
              WHERE id = $1
                AND organization_id = $2
            `,
            [
              subscriptionId,
              organizationId,
            ]
          );

        const oldPeriod =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          oldPeriod
        ).not.toBeNull();

        await expect(
          renewCommercialSubscription(
            organizationId,
            subscriptionId,
            new Date(
              "2027-02-15T00:00:01.000Z"
            )
          )
        ).rejects.toThrow();

        const after =
          await db.query(
            `
              SELECT
                current_period_start,
                current_period_end
              FROM commercial_subscriptions
              WHERE id = $1
                AND organization_id = $2
            `,
            [
              subscriptionId,
              organizationId,
            ]
          );

        expect(
          after.rows[0]
        ).toEqual(
          before.rows[0]
        );

        const restoredPeriod =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          restoredPeriod
        ).not.toBeNull();

        expect(
          restoredPeriod?.id
        ).toBe(
          oldPeriod?.id
        );

        expect(
          restoredPeriod?.status
        ).toBe("open");

        const openCount =
          await db.query(
            `
              SELECT COUNT(*)::int AS count
              FROM commercial_billing_periods
              WHERE subscription_id = $1
                AND status = 'open'
            `,
            [subscriptionId]
          );

        expect(
          openCount.rows[0].count
        ).toBe(1);
      }
    );
  }
);
