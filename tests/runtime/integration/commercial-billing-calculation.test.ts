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
  createCommercialUsageAllowance,
  assignCommercialUsageAllowanceToPlanVersion,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  getCurrentCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

import {
  calculateCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/calculation-service";

describe(
  "Commercial billing calculation",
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
            "Commercial Billing Calculation",
            `billing-calculation-${Date.now()}-${Math.random()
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
            `billing-calculation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Billing Calculation Plan",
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

      const allowance =
        await createCommercialUsageAllowance({
          key:
            `billing-calculation-allowance-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          metric:
            "call_duration",
          unit:
            "seconds",
          includedQuantity:
            600,
        });

      await assignCommercialUsageAllowanceToPlanVersion({
        planVersionId:
          version.id,
        allowanceKey:
          allowance.key,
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
          INSERT INTO usage_events (
            organization_id,
            metric,
            unit,
            quantity,
            measurement_quality,
            source,
            recorded_at
          )
          VALUES (
            $1,
            'call_duration',
            'seconds',
            700,
            'measured',
            'billing-calculation-test',
            '2027-01-20T10:00:00.000Z'
          )
        `,
        [organizationId]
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

    it(
      "calculates the base subscription charge and preserves usage state",
      async () => {
        const billingPeriod =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          billingPeriod
        ).not.toBeNull();

        const subscription =
          await db.query(
            `
              SELECT *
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
          subscription.rows
        ).toHaveLength(1);

        const row =
          subscription.rows[0];

        const loadedSubscription = {
          id:
            row.id,
          organizationId:
            row.organization_id,
          planId:
            row.plan_id,
          planVersionId:
            row.plan_version_id,
          status:
            row.status,
          billingInterval:
            row.billing_interval,
          currency:
            row.currency,
          amountMinor:
            Number(
              row.amount_minor
            ),
          catalogSnapshot:
            row.catalog_snapshot,
          startedAt:
            row.started_at,
          currentPeriodStart:
            row.current_period_start,
          currentPeriodEnd:
            row.current_period_end,
          canceledAt:
            row.canceled_at ?? null,
          metadata:
            row.metadata ?? {},
          createdAt:
            row.created_at,
          updatedAt:
            row.updated_at,
        };

        if (!billingPeriod) {
          throw new Error(
            "Billing period was not created"
          );
        }

        const calculation =
          await calculateCommercialBillingPeriod(
            billingPeriod,
            loadedSubscription
          );

        expect(
          calculation.baseChargeMinor
        ).toBe(499900);

        expect(
          calculation.totalChargeMinor
        ).toBe(499900);

        expect(
          calculation.currency
        ).toBe("PKR");

        expect(
          calculation.usageEvaluations
        ).toHaveLength(1);

        expect(
          calculation
            .usageEvaluations[0]
            .consumedQuantity
        ).toBe(700);

        expect(
          calculation
            .usageEvaluations[0]
            .includedQuantity
        ).toBe(600);

        expect(
          calculation
            .usageEvaluations[0]
            .exhausted
        ).toBe(true);
      }
    );
  }
);
