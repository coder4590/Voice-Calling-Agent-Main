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

describe(
  "Commercial subscription period semantics",
  () => {
    let monthlyOrganizationId: string;
    let yearlyOrganizationId: string;
    let planId: string;

    const monthEndStart =
      new Date(
        "2027-01-31T00:00:00.000Z"
      );

    const yearlyStart =
      new Date(
        "2027-01-15T00:00:00.000Z"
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
            "Subscription Period Monthly",
            `subscription-period-monthly-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Subscription Period Yearly",
            `subscription-period-yearly-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      monthlyOrganizationId =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-period-monthly"
            )
        ).id;

      yearlyOrganizationId =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-period-yearly"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `subscription-period-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Subscription Period Plan",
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

      await createCommercialPrice({
        planVersionId:
          version.id,
        currency:
          "PKR",
        billingInterval:
          "yearly",
        amountMinor:
          4999000,
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          monthlyOrganizationId,
          yearlyOrganizationId,
        ]
      );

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
      "calculates a monthly period from a normal date",
      async () => {
        const subscription =
          await createCommercialSubscription({
            organizationId:
              monthlyOrganizationId,
            planId,
            billingInterval:
              "monthly",
            startedAt:
              new Date(
                "2027-01-15T00:00:00.000Z"
              ),
          });

        expect(
          subscription.currentPeriodStart.toISOString()
        ).toBe(
          "2027-01-15T00:00:00.000Z"
        );

        expect(
          subscription.currentPeriodEnd.toISOString()
        ).toBe(
          "2027-02-15T00:00:00.000Z"
        );
      }
    );

    it(
      "clamps a monthly period from January 31 to February's last day",
      async () => {
        const subscription =
          await createCommercialSubscription({
            organizationId:
              yearlyOrganizationId,
            planId,
            billingInterval:
              "monthly",
            startedAt:
              monthEndStart,
          });

        expect(
          subscription.currentPeriodStart.toISOString()
        ).toBe(
          "2027-01-31T00:00:00.000Z"
        );

        expect(
          subscription.currentPeriodEnd.toISOString()
        ).toBe(
          "2027-02-28T00:00:00.000Z"
        );
      }
    );

    it(
      "calculates a yearly period exactly one year later",
      async () => {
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
              "Subscription Period Yearly Extra",
              `subscription-period-yearly-extra-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const organizationId =
          organization.rows[0].id;

        try {
          const subscription =
            await createCommercialSubscription({
              organizationId,
              planId,
              billingInterval:
                "yearly",
              startedAt:
                yearlyStart,
            });

          expect(
            subscription.currentPeriodStart.toISOString()
          ).toBe(
            "2027-01-15T00:00:00.000Z"
          );

          expect(
            subscription.currentPeriodEnd.toISOString()
          ).toBe(
            "2028-01-15T00:00:00.000Z"
          );
        } finally {
          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [organizationId]
          );
        }
      }
    );
  }
);
