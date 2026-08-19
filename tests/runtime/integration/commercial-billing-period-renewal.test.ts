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
  "Commercial billing period renewal",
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
            "Commercial Billing Renewal",
            `commercial-billing-renewal-${Date.now()}-${Math.random()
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
            `commercial-billing-renewal-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Billing Renewal Plan",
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
      "finalizes the previous billing period and opens the next one atomically",
      async () => {
        const before =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          before
        ).not.toBeNull();

        if (!before) {
          throw new Error(
            "Initial billing period was not created"
          );
        }

        const originalSnapshot =
          JSON.stringify(
            before.catalogSnapshot
          );

        await renewCommercialSubscription(
          organizationId,
          subscriptionId,
          new Date(
            "2027-02-15T00:00:01.000Z"
          )
        );

        const after =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          after
        ).not.toBeNull();

        expect(
          after?.periodStart.toISOString()
        ).toBe(
          "2027-02-15T00:00:00.000Z"
        );

        expect(
          after?.periodEnd.toISOString()
        ).toBe(
          "2027-03-15T00:00:00.000Z"
        );

        expect(
          after?.status
        ).toBe("open");

        const previous =
          await db.query(
            `
              SELECT *
              FROM commercial_billing_periods
              WHERE id = $1
            `,
            [before.id]
          );

        expect(
          previous.rows
        ).toHaveLength(1);

        expect(
          previous.rows[0].status
        ).toBe("finalized");

        expect(
          previous.rows[0].finalized_at
        ).not.toBeNull();

        expect(
          previous.rows[0].period_start
        ).toEqual(
          before.periodStart
        );

        expect(
          previous.rows[0].period_end
        ).toEqual(
          before.periodEnd
        );

        expect(
          Number(
            previous.rows[0].amount_minor
          )
        ).toBe(
          before.amountMinor
        );

        expect(
          previous.rows[0].currency
        ).toBe(
          before.currency
        );

        expect(
          JSON.stringify(
            previous.rows[0].catalog_snapshot
          )
        ).toBe(
          originalSnapshot
        );
      }
    );
  }
);
