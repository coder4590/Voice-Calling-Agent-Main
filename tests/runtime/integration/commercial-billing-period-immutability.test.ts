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
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  getCurrentCommercialBillingPeriod,
  finalizeCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

describe(
  "Commercial billing period immutability",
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
            "Commercial Billing Immutability",
            `commercial-billing-immutability-${Date.now()}-${Math.random()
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
            `commercial-billing-immutability-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Billing Immutability Plan",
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
      "prevents mutation of finalized commercial terms",
      async () => {
        const current =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          current
        ).not.toBeNull();

        if (!current) {
          throw new Error(
            "Current billing period was not created"
          );
        }

        const finalized =
          await finalizeCommercialBillingPeriod(
            organizationId,
            subscriptionId,
            current.id,
            new Date(
              "2027-02-15T00:00:01.000Z"
            )
          );

        expect(
          finalized.status
        ).toBe("finalized");

        await expect(
          db.query(
            `
              UPDATE commercial_billing_periods
              SET amount_minor = $2
              WHERE id = $1
            `,
            [
              finalized.id,
              finalized.amountMinor + 1,
            ]
          )
        ).rejects.toThrow(
          "Finalized commercial billing period is immutable"
        );

        const persisted =
          await db.query(
            `
              SELECT
                amount_minor,
                status
              FROM commercial_billing_periods
              WHERE id = $1
            `,
            [finalized.id]
          );

        expect(
          Number(
            persisted.rows[0].amount_minor
          )
        ).toBe(
          finalized.amountMinor
        );

        expect(
          persisted.rows[0].status
        ).toBe("finalized");
      }
    );
  }
);
