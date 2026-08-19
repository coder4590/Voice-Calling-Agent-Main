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
  getCommercialPlan,
  resolveCommercialPlanVersion,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

describe("Commercial plan lifecycle", () => {
  let planId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const plan =
      await createCommercialPlan({
        key:
          `lifecycle-test-${Date.now()}`,
        name:
          "Lifecycle Test Plan",
      });

    planId =
      plan.id;

    await createCommercialPlanVersion({
      planId,
      effectiveFrom:
        new Date(
          "2027-01-01T00:00:00.000Z"
        ),
      effectiveUntil:
        null,
    });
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

  it("starts in draft", async () => {
    const plan =
      await getCommercialPlan(
        planId
      );

    expect(
      plan?.status
    ).toBe("draft");
  });

  it("does not resolve a draft plan", async () => {
    const resolved =
      await resolveCommercialPlanVersion(
        planId,
        new Date(
          "2027-02-01T00:00:00.000Z"
        )
      );

    expect(resolved).toBeNull();
  });

  it("activates the plan", async () => {
    const plan =
      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

    expect(
      plan.status
    ).toBe("active");

    const resolved =
      await resolveCommercialPlanVersion(
        planId,
        new Date(
          "2027-02-01T00:00:00.000Z"
        )
      );

    expect(
      resolved?.version
    ).toBe(1);
  });

  it("allows same-state transitions", async () => {
    const plan =
      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

    expect(
      plan.status
    ).toBe("active");
  });

  it("archives an active plan", async () => {
    const plan =
      await transitionCommercialPlanStatus(
        planId,
        "archived"
      );

    expect(
      plan.status
    ).toBe("archived");
  });

  it("rejects archived → active", async () => {
    await expect(
      transitionCommercialPlanStatus(
        planId,
        "active"
      )
    ).rejects.toThrow(
      "Invalid commercial plan status transition"
    );
  });
});
