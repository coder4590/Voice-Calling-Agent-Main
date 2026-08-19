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
  createCommercialEntitlement,
  createCommercialPlan,
  createCommercialPlanVersion,
  createCommercialPrice,
  transitionCommercialPlanStatus,
  assignCommercialEntitlementToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
  getCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

describe(
  "Commercial subscription historical integrity",
  () => {
    let organizationId: string;
    let planId: string;
    let planVersionId: string;
    let subscriptionId: string;
    let entitlementKey: string;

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
            "Subscription History Test",
            `subscription-history-${Date.now()}-${Math.random()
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
            `subscription-history-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Historical Integrity Plan",
          description:
            "Original commercial terms",
          visibility:
            "public",
          metadata: {
            generation:
              1,
          },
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
          metadata: {
            generation:
              1,
          },
        });

      planVersionId =
        version.id;

      entitlementKey =
        `subscription-history.feature-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}`;

      const entitlement =
        await createCommercialEntitlement({
          key:
            entitlementKey,
          name:
            "Original Feature",
          description:
            "Original entitlement",
          metadata: {
            generation:
              1,
          },
        });

      await assignCommercialEntitlementToPlanVersion({
        planVersionId,
        entitlementKey:
          entitlement.key,
      });

      await createCommercialPrice({
        planVersionId,
        currency:
          "PKR",
        billingInterval:
          "monthly",
        amountMinor:
          499900,
        metadata: {
          generation:
            1,
        },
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
            DELETE FROM commercial_plan_entitlements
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

      if (entitlementKey) {
        await db.query(
          `
            DELETE FROM commercial_plan_entitlements
            WHERE entitlement_key = $1
          `,
          [entitlementKey]
        );

        await db.query(
          `
            DELETE FROM commercial_entitlements
            WHERE key = $1
          `,
          [entitlementKey]
        );
      }
    });

    it(
      "preserves the original commercial terms after catalog mutation",
      async () => {
        const before =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(before).not.toBeNull();

        expect(
          before?.amountMinor
        ).toBe(499900);

        expect(
          before?.catalogSnapshot
            .prices[0]
            .amountMinor
        ).toBe(499900);

        expect(
          before?.catalogSnapshot
            .entitlements[0]
            .name
        ).toBe(
          "Original Feature"
        );

        expect(
          before?.catalogSnapshot
            .plan.metadata
            .generation
        ).toBe(1);
      }
    );

    it(
      "keeps the subscription snapshot unchanged when the catalog changes",
      async () => {
        await db.query(
          `
            UPDATE commercial_prices
            SET
              amount_minor = 799900,
              metadata = '{"generation":2}'::jsonb
            WHERE plan_version_id = $1
              AND billing_interval = 'monthly'
          `,
          [planVersionId]
        );

        await db.query(
          `
            UPDATE commercial_entitlements
            SET
              name = 'New Feature Name',
              description = 'New entitlement description',
              metadata = '{"generation":2}'::jsonb
            WHERE key = $1
          `,
          [entitlementKey]
        );

        await db.query(
          `
            UPDATE commercial_plans
            SET
              description = 'Updated commercial description',
              metadata = '{"generation":2}'::jsonb
            WHERE id = $1
          `,
          [planId]
        );

        const after =
          await getCommercialSubscription(
            organizationId,
            subscriptionId
          );

        expect(after).not.toBeNull();

        expect(
          after?.amountMinor
        ).toBe(499900);

        expect(
          after?.catalogSnapshot
            .prices[0]
            .amountMinor
        ).toBe(499900);

        expect(
          after?.catalogSnapshot
            .entitlements[0]
            .name
        ).toBe(
          "Original Feature"
        );

        expect(
          after?.catalogSnapshot
            .plan.description
        ).toBe(
          "Original commercial terms"
        );

        expect(
          after?.catalogSnapshot
            .plan.metadata
            .generation
        ).toBe(1);

        expect(
          after?.catalogSnapshot
            .entitlements[0]
            .metadata
            .generation
        ).toBe(1);

        expect(
          after?.catalogSnapshot
            .prices[0]
            .metadata
            .generation
        ).toBe(1);
      }
    );
  }
);
