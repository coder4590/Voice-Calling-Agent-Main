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
  buildCommercialCatalogSnapshot,
  createCommercialEntitlement,
  createCommercialPlan,
  createCommercialPlanVersion,
  createCommercialPrice,
  transitionCommercialPlanStatus,
  assignCommercialEntitlementToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

describe(
  "Commercial catalog historical snapshot",
  () => {
    let planId: string;
    let planVersionId: string;

    const entitlementKey =
      `snapshot-test.feature-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;

    beforeAll(async () => {
      await runPostgresMigrations();

      const plan =
        await createCommercialPlan({
          key:
            `snapshot-test-${Date.now()}`,
          name:
            "Snapshot Test Plan",
          description:
            "Initial description",
        });

      planId =
        plan.id;

      const entitlement =
        await createCommercialEntitlement({
          key:
            entitlementKey,
          name:
            "Snapshot Feature",
          description:
            "Initial entitlement",
          metadata: {
            level:
              "standard",
          },
        });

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

      planVersionId =
        version.id;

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
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );
    });

    afterAll(async () => {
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
    });

    it(
      "captures plan, version, price, and entitlement state",
      async () => {
        const snapshot =
          await buildCommercialCatalogSnapshot(
            planVersionId
          );

        expect(snapshot).not.toBeNull();

        expect(
          snapshot?.plan.id
        ).toBe(planId);

        expect(
          snapshot?.planVersion.id
        ).toBe(planVersionId);

        expect(
          snapshot?.prices
        ).toHaveLength(1);

        expect(
          snapshot?.prices[0].amountMinor
        ).toBe(499900);

        expect(
          snapshot?.entitlements[0].key
        ).toBe(
          entitlementKey
        );

        expect(
          snapshot?.snapshotVersion
        ).toBe(1);
      }
    );

    it(
      "does not expose live mutable metadata references",
      async () => {
        const snapshot =
          await buildCommercialCatalogSnapshot(
            planVersionId
          );

        if (!snapshot) {
          throw new Error(
            "Snapshot was not created"
          );
        }

        snapshot.plan.metadata.localTest =
          "changed";

        snapshot.prices[0].metadata.localTest =
          "changed";

        const secondSnapshot =
          await buildCommercialCatalogSnapshot(
            planVersionId
          );

        expect(
          secondSnapshot?.plan.metadata.localTest
        ).toBeUndefined();

        expect(
          secondSnapshot?.prices[0]
            .metadata.localTest
        ).toBeUndefined();
      }
    );
  }
);
