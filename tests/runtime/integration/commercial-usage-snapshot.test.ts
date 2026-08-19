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
  "Commercial usage snapshot semantics",
  () => {
    let organizationId: string;
    let planId: string;
    let planVersionId: string;
    let allowanceKey: string;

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
            "Commercial Usage Snapshot",
            `commercial-usage-snapshot-${Date.now()}-${Math.random()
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
            `commercial-usage-snapshot-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Usage Snapshot Plan",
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

      planVersionId =
        version.id;

      await createCommercialPrice({
        planVersionId,
        currency:
          "PKR",
        billingInterval:
          "monthly",
        amountMinor:
          499900,
      });

      allowanceKey =
        `snapshot.allowance-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;

      const allowance =
        await createCommercialUsageAllowance({
          key:
            allowanceKey,
          metric:
            "call_duration",
          unit:
            "seconds",
          includedQuantity:
            600,
        });

      await assignCommercialUsageAllowanceToPlanVersion({
        planVersionId,
        allowanceKey:
          allowance.key,
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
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
          VALUES (
            $1,
            'call_duration',
            'seconds',
            500,
            'measured',
            'snapshot-test',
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
            WHERE plan_version_id = $1
          `,
          [planVersionId]
        );

        await db.query(
          `
            DELETE FROM commercial_plan_allowances
            WHERE plan_version_id = $1
          `,
          [planVersionId]
        );

        await db.query(
          `
            DELETE FROM commercial_plan_versions
            WHERE id = $1
          `,
          [planVersionId]
        );

        await db.query(
          `
            DELETE FROM commercial_plans
            WHERE id = $1
          `,
          [planId]
        );
      }

      await db.query(
        `
          DELETE FROM commercial_usage_allowances
          WHERE key = $1
        `,
        [allowanceKey]
      );
    });

    it(
      "uses the subscription snapshot after the live allowance changes",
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

        const row =
          subscription.rows[0];

        expect(
          row.catalog_snapshot.allowances[0]
            .includedQuantity
        ).toBe(600);

        await db.query(
          `
            UPDATE commercial_usage_allowances
            SET included_quantity = 1000
            WHERE key = $1
          `,
          [allowanceKey]
        );

        const subscriptionObject = {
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
            Number(row.amount_minor),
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

        const liveAllowance =
          await db.query(
            `
              SELECT included_quantity
              FROM commercial_usage_allowances
              WHERE key = $1
            `,
            [allowanceKey]
          );

        expect(
          Number(
            liveAllowance.rows[0]
              .included_quantity
          )
        ).toBe(1000);

        const evaluations =
          await evaluateCommercialSubscriptionUsage(
            subscriptionObject,
            from,
            to
          );

        expect(
          evaluations
        ).toHaveLength(1);

        expect(
          evaluations[0].includedQuantity
        ).toBe(600);

        expect(
          evaluations[0].consumedQuantity
        ).toBe(500);

        expect(
          evaluations[0].remainingQuantity
        ).toBe(100);

        expect(
          evaluations[0].exhausted
        ).toBe(false);
      }
    );
  }
);
