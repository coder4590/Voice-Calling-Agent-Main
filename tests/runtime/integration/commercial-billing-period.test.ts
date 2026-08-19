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
  "Commercial billing period ledger",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;

    const periodStart =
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
            "Commercial Billing Period Test",
            `commercial-billing-period-${Date.now()}-${Math.random()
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
            `commercial-billing-period-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Billing Period Plan",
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
            periodStart,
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
      "creates an open ledger row automatically with the subscription",
      async () => {
        const current =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          current
        ).not.toBeNull();

        expect(
          current?.status
        ).toBe("open");

        expect(
          current?.periodStart.toISOString()
        ).toBe(
          "2027-01-15T00:00:00.000Z"
        );

        expect(
          current?.periodEnd.toISOString()
        ).toBe(
          "2027-02-15T00:00:00.000Z"
        );

        expect(
          current?.amountMinor
        ).toBe(499900);

        expect(
          current?.currency
        ).toBe("PKR");
      }
    );

    it(
      "returns the current open period only for its organization",
      async () => {
        const current =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          current
        ).not.toBeNull();

        expect(
          current?.subscriptionId
        ).toBe(
          subscriptionId
        );

        const foreign =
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
              "Billing Period Foreign",
              `billing-period-foreign-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const foreignOrganizationId =
          foreign.rows[0].id;

        try {
          const result =
            await getCurrentCommercialBillingPeriod(
              foreignOrganizationId,
              subscriptionId
            );

          expect(
            result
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

    it(
      "finalizes an open billing period without changing its commercial terms",
      async () => {
        const current =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        if (!current) {
          throw new Error(
            "Current billing period was not created"
          );
        }

        const originalSnapshot =
          JSON.stringify(
            current.catalogSnapshot
          );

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

        expect(
          finalized.finalizedAt
        ).not.toBeNull();

        expect(
          finalized.periodStart
        ).toEqual(
          current.periodStart
        );

        expect(
          finalized.periodEnd
        ).toEqual(
          current.periodEnd
        );

        expect(
          finalized.amountMinor
        ).toBe(
          current.amountMinor
        );

        expect(
          finalized.currency
        ).toBe(
          current.currency
        );

        expect(
          JSON.stringify(
            finalized.catalogSnapshot
          )
        ).toBe(
          originalSnapshot
        );

        const open =
          await getCurrentCommercialBillingPeriod(
            organizationId,
            subscriptionId
          );

        expect(
          open
        ).toBeNull();
      }
    );
  }
);
