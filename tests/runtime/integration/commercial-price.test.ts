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
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialPrice,
  getCommercialPrice,
  listCommercialPricesForPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

describe("Commercial price model", () => {
  let planId: string;
  let planVersionId: string;

  beforeAll(async () => {
    await runPostgresMigrations();

    const plan =
      await createCommercialPlan({
        key: `price-test-${Date.now()}`,
        name: "Price Test Plan",
      });

    planId = plan.id;

    const version =
      await createCommercialPlanVersion({
        planId,
        effectiveFrom:
          new Date("2027-01-01T00:00:00.000Z"),
        effectiveUntil: null,
      });

    planVersionId = version.id;
  });

  afterAll(async () => {
    if (planVersionId) {
      await db.query(
        `
          DELETE FROM commercial_prices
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
  });

  it("creates and reads a monthly price", async () => {
    const price =
      await createCommercialPrice({
        planVersionId,
        currency: "PKR",
        billingInterval: "monthly",
        amountMinor: 499900,
      });

    expect(price.currency).toBe("PKR");
    expect(price.billingInterval).toBe("monthly");
    expect(price.amountMinor).toBe(499900);

    const loaded =
      await getCommercialPrice(price.id);

    expect(loaded?.id).toBe(price.id);
    expect(loaded?.amountMinor).toBe(499900);
  });

  it("supports a yearly price on the same plan version", async () => {
    await createCommercialPrice({
      planVersionId,
      currency: "PKR",
      billingInterval: "yearly",
      amountMinor: 4999000,
    });

    const prices =
      await listCommercialPricesForPlanVersion(
        planVersionId
      );

    expect(prices).toHaveLength(2);

    expect(prices[0].billingInterval).toBe("monthly");
    expect(prices[0].amountMinor).toBe(499900);

    expect(prices[1].billingInterval).toBe("yearly");
    expect(prices[1].amountMinor).toBe(4999000);
  });

  it("rejects unsupported currencies", async () => {
    await expect(
      createCommercialPrice({
        planVersionId,
        currency: "EUR",
        billingInterval: "monthly",
        amountMinor: 1000,
      })
    ).rejects.toThrow(
      "Unsupported commercial currency: EUR"
    );
  });

  it("rejects negative amounts", async () => {
    await expect(
      createCommercialPrice({
        planVersionId,
        currency: "PKR",
        billingInterval: "monthly",
        amountMinor: -1,
      })
    ).rejects.toThrow(
      "non-negative safe integer"
    );
  });

  it("rejects unsafe integer amounts", async () => {
    await expect(
      createCommercialPrice({
        planVersionId,
        currency: "USD",
        billingInterval: "monthly",
        amountMinor:
          Number.MAX_SAFE_INTEGER + 1,
      })
    ).rejects.toThrow(
      "non-negative safe integer"
    );
  });
});
