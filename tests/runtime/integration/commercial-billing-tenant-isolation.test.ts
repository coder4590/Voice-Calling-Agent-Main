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

import {
  calculateCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/calculation-service";

import {
  reconcileCommercialBillingPeriodUsage,
} from "../../../src/control-plane/commercial/billing/reconciliation-service";

describe(
  "Commercial billing tenant isolation",
  () => {
    let organizationA: string;
    let organizationB: string;
    let planId: string;
    let subscriptionAId: string;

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
            "Billing Tenant A",
            `billing-tenant-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Billing Tenant B",
            `billing-tenant-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationA =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "billing-tenant-a-"
            )
        ).id;

      organizationB =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "billing-tenant-b-"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `billing-tenant-isolation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Billing Tenant Isolation Plan",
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

      const subscriptionA =
        await createCommercialSubscription({
          organizationId:
            organizationA,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-15T00:00:00.000Z"
            ),
        });

      subscriptionAId =
        subscriptionA.id;
    });

    afterAll(async () => {
      if (organizationA) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id IN ($1, $2)
          `,
          [
            organizationA,
            organizationB,
          ]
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
      "rejects cross-tenant reads, finalization, calculation, and reconciliation",
      async () => {
        const ownerPeriod =
          await getCurrentCommercialBillingPeriod(
            organizationA,
            subscriptionAId
          );

        expect(
          ownerPeriod
        ).not.toBeNull();

        if (!ownerPeriod) {
          throw new Error(
            "Owner billing period was not created"
          );
        }

        const foreignRead =
          await getCurrentCommercialBillingPeriod(
            organizationB,
            subscriptionAId
          );

        expect(
          foreignRead
        ).toBeNull();

        await expect(
          finalizeCommercialBillingPeriod(
            organizationB,
            subscriptionAId,
            ownerPeriod.id,
            new Date(
              "2027-02-15T00:00:01.000Z"
            )
          )
        ).rejects.toThrow(
          "Commercial billing period not found"
        );

        const foreignSubscription =
          await createCommercialSubscription({
            organizationId:
              organizationB,
            planId,
            billingInterval:
              "monthly",
            startedAt:
              new Date(
                "2027-01-15T00:00:00.000Z"
              ),
          });

        await expect(
          calculateCommercialBillingPeriod(
            ownerPeriod,
            foreignSubscription
          )
        ).rejects.toThrow(
          "Billing period subscription mismatch"
        );

        const calculation =
          {
            billingPeriodId:
              ownerPeriod.id,
            organizationId:
              organizationB,
            subscriptionId:
              foreignSubscription.id,
            currency:
              ownerPeriod.currency,
            baseChargeMinor:
              ownerPeriod.amountMinor,
            usageEvaluations: [],
            totalChargeMinor:
              ownerPeriod.amountMinor,
            catalogSnapshot:
              ownerPeriod.catalogSnapshot,
          };

        await expect(
          reconcileCommercialBillingPeriodUsage(
            ownerPeriod,
            calculation
          )
        ).rejects.toThrow(
          "Billing calculation organization mismatch"
        );
      }
    );
  }
);
