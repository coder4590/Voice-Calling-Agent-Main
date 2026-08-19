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
  evaluateCommercialSubscriptionUsageForOrganization,
} from "../../../src/control-plane/commercial/usage/service";

describe(
  "Commercial usage organization boundary",
  () => {
    let organizationA: string;
    let organizationB: string;
    let planId: string;
    let subscriptionId: string;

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

      const organizations =
        await db.query(
          `
            INSERT INTO organizations (
              name,
              slug,
              industry
            )
            VALUES
              ($1, $2, $3),
              ($4, $5, $6)
            RETURNING id, slug
          `,
          [
            "Commercial Usage Owner",
            `commercial-usage-owner-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Commercial Usage Foreign",
            `commercial-usage-foreign-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationA =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "commercial-usage-owner"
            )
        ).id;

      organizationB =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "commercial-usage-foreign"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `commercial-usage-boundary-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Usage Boundary Plan",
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

      const allowance =
        await createCommercialUsageAllowance({
          key:
            `commercial-usage-boundary-allowance-${Date.now()}-${Math.random()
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
          organizationId:
            organizationA,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            from,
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
            250,
            'measured',
            'boundary-test',
            '2027-01-20T10:00:00.000Z'
          )
        `,
        [organizationA]
      );
    });

    afterAll(async () => {
      if (organizationA) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationA]
        );
      }

      if (organizationB) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationB]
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
      "evaluates usage for the owning organization",
      async () => {
        const result =
          await evaluateCommercialSubscriptionUsageForOrganization(
            organizationA,
            subscriptionId,
            from,
            to
          );

        expect(
          result
        ).toHaveLength(1);

        expect(
          result[0].consumedQuantity
        ).toBe(250);
      }
    );

    it(
      "rejects access through another organization",
      async () => {
        await expect(
          evaluateCommercialSubscriptionUsageForOrganization(
            organizationB,
            subscriptionId,
            from,
            to
          )
        ).rejects.toThrow(
          "Commercial subscription not found"
        );
      }
    );
  }
);
