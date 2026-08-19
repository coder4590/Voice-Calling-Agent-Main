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
  transitionCommercialPlanStatus,
  assignCommercialUsageAllowanceToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  evaluateCommercialSubscriptionUsage,
} from "../../../src/control-plane/commercial/usage/service";

describe(
  "Commercial usage multiple metrics",
  () => {
    let organizationId: string;
    let planId: string;

    const from =
      new Date(
        "2027-01-15T00:00:00.000Z"
      );

    const to =
      new Date(
        "2027-02-15T00:00:00.000Z"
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
            "Commercial Usage Multi Metric",
            `commercial-usage-multi-${Date.now()}-${Math.random()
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
            `commercial-usage-multi-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Multi Metric Plan",
          visibility:
            "public",
        });

      planId =
        plan.id;

      const version =
        await createCommercialPlanVersion({
          planId,
          effectiveFrom:
            from,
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

      const callAllowance =
        await createCommercialUsageAllowance({
          key:
            `multi.call-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          metric:
            "call_duration",
          unit:
            "seconds",
          includedQuantity:
            600,
        });

      const inputAllowance =
        await createCommercialUsageAllowance({
          key:
            `multi.input-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          metric:
            "input_tokens",
          unit:
            "tokens",
          includedQuantity:
            1000,
        });

      const outputAllowance =
        await createCommercialUsageAllowance({
          key:
            `multi.output-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          metric:
            "output_tokens",
          unit:
            "tokens",
          includedQuantity:
            500,
        });

      for (
        const allowance of [
          callAllowance,
          inputAllowance,
          outputAllowance,
        ]
      ) {
        await assignCommercialUsageAllowanceToPlanVersion({
          planVersionId:
            version.id,
          allowanceKey:
            allowance.key,
        });
      }

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

      const {
        createCommercialSubscription,
      } = await import(
        "../../../src/control-plane/commercial/subscriptions/service"
      );

      await createCommercialSubscription({
        organizationId,
        planId,
        billingInterval:
          "monthly",
        startedAt:
          from,
      });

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
          VALUES
            (
              $1,
              'call_duration',
              'seconds',
              600,
              'measured',
              'multi-test',
              '2027-01-20T10:00:00.000Z'
            ),
            (
              $1,
              'input_tokens',
              'tokens',
              1000,
              'estimated',
              'multi-test',
              '2027-01-21T10:00:00.000Z'
            ),
            (
              $1,
              'output_tokens',
              'tokens',
              750,
              'estimated',
              'multi-test',
              '2027-01-22T10:00:00.000Z'
            ),
            (
              $1,
              'total_tokens',
              'tokens',
              900,
              'estimated',
              'multi-test',
              '2027-01-23T10:00:00.000Z'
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
      "evaluates each allowance independently without cross-metric contamination",
      async () => {
        const subscription =
          await db.query(
            `
              SELECT *
              FROM commercial_subscriptions
              WHERE organization_id = $1
              LIMIT 1
            `,
            [organizationId]
          );

        expect(
          subscription.rows
        ).toHaveLength(1);

        const result =
          await evaluateCommercialSubscriptionUsage(
            {
              id:
                subscription.rows[0].id,
              organizationId:
                subscription.rows[0]
                  .organization_id,
              planId:
                subscription.rows[0].plan_id,
              planVersionId:
                subscription.rows[0]
                  .plan_version_id,
              status:
                subscription.rows[0].status,
              billingInterval:
                subscription.rows[0]
                  .billing_interval,
              currency:
                subscription.rows[0].currency,
              amountMinor:
                Number(
                  subscription.rows[0]
                    .amount_minor
                ),
              catalogSnapshot:
                subscription.rows[0]
                  .catalog_snapshot,
              startedAt:
                subscription.rows[0]
                  .started_at,
              currentPeriodStart:
                subscription.rows[0]
                  .current_period_start,
              currentPeriodEnd:
                subscription.rows[0]
                  .current_period_end,
              canceledAt:
                subscription.rows[0]
                  .canceled_at ?? null,
              metadata:
                subscription.rows[0]
                  .metadata ?? {},
              createdAt:
                subscription.rows[0]
                  .created_at,
              updatedAt:
                subscription.rows[0]
                  .updated_at,
            },
            from,
            to
          );

        expect(
          result
        ).toHaveLength(3);

        const byMetric =
          new Map(
            result.map(
              (item) => [
                item.metric,
                item,
              ]
            )
          );

        expect(
          byMetric.get(
            "call_duration"
          )
        ).toMatchObject({
          includedQuantity:
            600,
          consumedQuantity:
            600,
          remainingQuantity:
            0,
          exhausted:
            true,
        });

        expect(
          byMetric.get(
            "input_tokens"
          )
        ).toMatchObject({
          includedQuantity:
            1000,
          consumedQuantity:
            1000,
          remainingQuantity:
            0,
          exhausted:
            true,
        });

        expect(
          byMetric.get(
            "output_tokens"
          )
        ).toMatchObject({
          includedQuantity:
            500,
          consumedQuantity:
            750,
          remainingQuantity:
            0,
          exhausted:
            true,
        });
      }
    );
  }
);
