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
  resolveCommercialPlanVersion,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

describe("Commercial plan versioning", () => {
  let planId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const plan =
      await createCommercialPlan({
        key:
          `version-test-${Date.now()}`,
        name:
          "Version Test Plan",
      });

    planId =
      plan.id;
  });

  afterAll(async () => {
    if (planId) {
      await db.query(
        `
          DELETE FROM commercial_plans
          WHERE id = $1
        `,
        [planId]
      );
    }
  });

  it("creates sequential plan versions", async () => {
    const first =
      await createCommercialPlanVersion({
        planId,
        effectiveFrom:
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
        effectiveUntil:
          new Date(
            "2027-06-01T00:00:00.000Z"
          ),
      });

    const second =
      await createCommercialPlanVersion({
        planId,
        effectiveFrom:
          new Date(
            "2027-06-01T00:00:00.000Z"
          ),
        effectiveUntil:
          null,
      });

    expect(
      first.version
    ).toBe(1);

    expect(
      second.version
    ).toBe(2);

    await transitionCommercialPlanStatus(
      planId,
      "active"
    );
  });

  it("resolves the version effective at a given instant", async () => {
    const beforeSecond =
      await resolveCommercialPlanVersion(
        planId,
        new Date(
          "2027-05-31T23:59:59.000Z"
        )
      );

    const afterSecond =
      await resolveCommercialPlanVersion(
        planId,
        new Date(
          "2027-06-01T00:00:00.000Z"
        )
      );

    expect(
      beforeSecond?.version
    ).toBe(1);

    expect(
      afterSecond?.version
    ).toBe(2);
  });

  it("rejects overlapping effective windows", async () => {
    await expect(
      createCommercialPlanVersion({
        planId,
        effectiveFrom:
          new Date(
            "2027-05-15T00:00:00.000Z"
          ),
        effectiveUntil:
          new Date(
            "2027-06-15T00:00:00.000Z"
          ),
      })
    ).rejects.toThrow(
      "effective window overlaps"
    );
  });

  it("returns null when no version is effective", async () => {
    const result =
      await resolveCommercialPlanVersion(
        planId,
        new Date(
          "2026-12-31T23:59:59.000Z"
        )
      );

    expect(result).toBeNull();
  });
});
