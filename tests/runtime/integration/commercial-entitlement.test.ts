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
  getCommercialEntitlement,
  listCommercialEntitlementsForPlanVersion,
  assignCommercialEntitlementToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

describe("Commercial entitlement model", () => {
  let planId: string;
  let planVersionId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const plan =
      await createCommercialPlan({
        key:
          `entitlement-test-${Date.now()}`,
        name:
          "Entitlement Test Plan",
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

    planVersionId =
      version.id;
  });

  afterAll(async () => {
    if (planVersionId) {
      await db.query(
        `
          DELETE FROM commercial_plan_entitlements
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
    }

    if (planId) {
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
        DELETE FROM commercial_entitlements
        WHERE key LIKE 'entitlement-test.%'
      `
    );
  });

  it("creates and reads an entitlement", async () => {
    const entitlement =
      await createCommercialEntitlement({
        key:
          "entitlement-test.analytics",
        name:
          "Advanced Analytics",
        description:
          "Access to advanced analytics",
      });

    expect(
      entitlement.key
    ).toBe(
      "entitlement-test.analytics"
    );

    const loaded =
      await getCommercialEntitlement(
        entitlement.key
      );

    expect(
      loaded?.name
    ).toBe(
      "Advanced Analytics"
    );
  });

  it("assigns an entitlement to a plan version", async () => {
    await assignCommercialEntitlementToPlanVersion({
      planVersionId,
      entitlementKey:
        "entitlement-test.analytics",
    });

    const entitlements =
      await listCommercialEntitlementsForPlanVersion(
        planVersionId
      );

    expect(
      entitlements
    ).toHaveLength(1);

    expect(
      entitlements[0].key
    ).toBe(
      "entitlement-test.analytics"
    );
  });

  it("is idempotent when assigning the same entitlement twice", async () => {
    await assignCommercialEntitlementToPlanVersion({
      planVersionId,
      entitlementKey:
        "entitlement-test.analytics",
    });

    await assignCommercialEntitlementToPlanVersion({
      planVersionId,
      entitlementKey:
        "entitlement-test.analytics",
    });

    const entitlements =
      await listCommercialEntitlementsForPlanVersion(
        planVersionId
      );

    expect(
      entitlements
        .filter(
          (item) =>
            item.key ===
            "entitlement-test.analytics"
        )
    ).toHaveLength(1);
  });
});
