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
  createCommercialUsageAllowance,
  getCommercialUsageAllowance,
  listCommercialUsageAllowancesForPlanVersion,
  assignCommercialUsageAllowanceToPlanVersion,
} from "../../../src/control-plane/commercial/catalog/service";

describe("Commercial usage allowance model", () => {
  let planId: string;
  let planVersionId: string;

  const testSuffix =
    `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  beforeAll(async () => {
    await runPostgresMigrations();

    const plan =
      await createCommercialPlan({
        key:
          `allowance-test-${Date.now()}`,
        name:
          "Allowance Test Plan",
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
          DELETE FROM commercial_plan_allowances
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
        DELETE FROM commercial_usage_allowances
        WHERE key LIKE $1
      `,
      [`allowance-test-%-${testSuffix}%`]
    );
  });

  it("creates and reads a call-duration allowance", async () => {
    const allowance =
      await createCommercialUsageAllowance({
        key:
          `allowance-test.voice-minutes-${testSuffix}`,
        metric:
          "call_duration",
        unit:
          "seconds",
        includedQuantity:
          3600,
      });

    expect(
      allowance.metric
    ).toBe("call_duration");

    expect(
      allowance.unit
    ).toBe("seconds");

    expect(
      allowance.includedQuantity
    ).toBe(3600);

    const loaded =
      await getCommercialUsageAllowance(
        allowance.key
      );

    expect(
      loaded?.includedQuantity
    ).toBe(3600);
  });

  it("supports token allowances using the real Phase 4 token metrics", async () => {
    await createCommercialUsageAllowance({
      key:
        `allowance-test-input-tokens-${testSuffix}`,
      metric:
        "input_tokens",
      unit:
        "tokens",
      includedQuantity:
        1_000_000,
    });

    await createCommercialUsageAllowance({
      key:
        `allowance-test-output-tokens-${testSuffix}`,
      metric:
        "output_tokens",
      unit:
        "tokens",
      includedQuantity:
        500_000,
    });

    const input =
      await getCommercialUsageAllowance(
        `allowance-test-input-tokens-${testSuffix}`
      );

    const output =
      await getCommercialUsageAllowance(
        `allowance-test-output-tokens-${testSuffix}`
      );

    expect(
      input?.unit
    ).toBe("tokens");

    expect(
      output?.unit
    ).toBe("tokens");
  });

  it("rejects a metric with the wrong unit", async () => {
    await expect(
      createCommercialUsageAllowance({
        key:
          `allowance-test-invalid-unit-${testSuffix}`,
        metric:
          "call_duration",
        unit:
          "tokens",
        includedQuantity:
          100,
      })
    ).rejects.toThrow(
      "expected seconds"
    );
  });

  it("rejects negative included usage", async () => {
    await expect(
      createCommercialUsageAllowance({
        key:
          `allowance-test-negative-${testSuffix}`,
        metric:
          "input_tokens",
        unit:
          "tokens",
        includedQuantity:
          -1,
      })
    ).rejects.toThrow(
      "non-negative finite number"
    );
  });

  it("assigns an allowance to a plan version idempotently", async () => {
    await assignCommercialUsageAllowanceToPlanVersion({
      planVersionId,
      allowanceKey:
        `allowance-test.voice-minutes-${testSuffix}`,
    });

    await assignCommercialUsageAllowanceToPlanVersion({
      planVersionId,
      allowanceKey:
        `allowance-test.voice-minutes-${testSuffix}`,
    });

    const allowances =
      await listCommercialUsageAllowancesForPlanVersion(
        planVersionId
      );

    expect(
      allowances.filter(
        (allowance) =>
          allowance.key ===
          `allowance-test.voice-minutes-${testSuffix}`
      )
    ).toHaveLength(1);
  });
});
