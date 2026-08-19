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
  getCurrentCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

describe(
  "Commercial subscription concurrency",
  () => {
    let organizationId: string;
    let secondOrganizationId: string;
    let planId: string;

    const startedAt =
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
              (
                $1,
                $2,
                $3
              ),
              (
                $4,
                $5,
                $6
              )
            RETURNING id, slug
          `,
          [
            "Subscription Race A",
            `subscription-race-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Subscription Race B",
            `subscription-race-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationId =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-race-a"
            )
        ).id;

      secondOrganizationId =
        organizations.rows.find(
          (row) =>
            row.slug.includes(
              "subscription-race-b"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `subscription-race-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Subscription Race Plan",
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
    });

    afterAll(async () => {
      if (organizationId) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id IN ($1, $2)
          `,
          [
            organizationId,
            secondOrganizationId,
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
      "allows exactly one current subscription under a concurrent race",
      async () => {
        const results =
          await Promise.allSettled([
            createCommercialSubscription({
              organizationId,
              planId,
              billingInterval:
                "monthly",
              startedAt,
            }),

            createCommercialSubscription({
              organizationId,
              planId,
              billingInterval:
                "monthly",
              startedAt,
            }),
          ]);

        const fulfilled =
          results.filter(
            (result) =>
              result.status ===
              "fulfilled"
          );

        const rejected =
          results.filter(
            (result) =>
              result.status ===
              "rejected"
          );

        expect(
          fulfilled
        ).toHaveLength(1);

        expect(
          rejected
        ).toHaveLength(1);

        expect(
          rejected[0].reason
        ).toMatchObject({
          message:
            "Organization already has a current commercial subscription",
        });

        const current =
          await getCurrentCommercialSubscription(
            organizationId
          );

        expect(
          current
        ).not.toBeNull();

        const count =
          await db.query(
            `
              SELECT COUNT(*)::int AS count
              FROM commercial_subscriptions
              WHERE organization_id = $1
                AND status IN (
                  'trialing',
                  'active',
                  'past_due'
                )
            `,
            [organizationId]
          );

        expect(
          count.rows[0].count
        ).toBe(1);
      }
    );

    it(
      "allows another organization to have its own current subscription",
      async () => {
        const subscription =
          await createCommercialSubscription({
            organizationId:
              secondOrganizationId,
            planId,
            billingInterval:
              "monthly",
            startedAt,
          });

        expect(
          subscription.organizationId
        ).toBe(
          secondOrganizationId
        );

        const count =
          await db.query(
            `
              SELECT COUNT(*)::int AS count
              FROM commercial_subscriptions
              WHERE organization_id = $1
                AND status IN (
                  'trialing',
                  'active',
                  'past_due'
                )
            `,
            [secondOrganizationId]
          );

        expect(
          count.rows[0].count
        ).toBe(1);
      }
    );
  }
);
