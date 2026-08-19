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
  getCommercialBillingOverview,
} from "../../../src/control-plane/commercial/billing/facade";

describe(
  "Commercial billing facade",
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
            "Commercial Billing Facade",
            `commercial-billing-facade-${Date.now()}-${Math.random()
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
            `commercial-billing-facade-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Billing Facade Plan",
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
      "returns one organization-scoped billing overview",
      async () => {
        const overview =
          await getCommercialBillingOverview(
            organizationId,
            subscriptionId
          );

        expect(
          overview
        ).not.toBeNull();

        expect(
          overview?.billingPeriod.organizationId
        ).toBe(
          organizationId
        );

        expect(
          overview?.billingPeriod.subscriptionId
        ).toBe(
          subscriptionId
        );

        expect(
          overview?.calculation.billingPeriodId
        ).toBe(
          overview?.billingPeriod.id
        );

        expect(
          overview?.calculation.totalChargeMinor
        ).toBe(499900);

        expect(
          overview?.reconciliation.billingPeriodId
        ).toBe(
          overview?.billingPeriod.id
        );

        expect(
          overview?.reconciliation.matched
        ).toBe(true);
      }
    );

    it(
      "returns null for a foreign organization",
      async () => {
        const foreign =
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
              "Commercial Billing Facade Foreign",
              `commercial-billing-facade-foreign-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const foreignOrganizationId =
          foreign.rows[0].id;

        try {
          const overview =
            await getCommercialBillingOverview(
              foreignOrganizationId,
              subscriptionId
            );

          expect(
            overview
          ).toBeNull();
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [foreignOrganizationId]
          );
        }
      }
    );
  }
);
