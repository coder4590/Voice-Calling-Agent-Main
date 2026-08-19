import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

describe("Commercial subscription schema", () => {
  let organizationId: string;
  let planId: string;
  let planVersionId: string;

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
          "Subscription Schema Test",
          `subscription-schema-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          "voice-ai",
        ]
      );

    organizationId =
      organization.rows[0].id;

    const plan =
      await db.query(
        `
          INSERT INTO commercial_plans (
            key,
            name,
            status
          )
          VALUES (
            $1,
            $2,
            'active'
          )
          RETURNING id
        `,
        [
          `subscription-schema-plan-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          "Subscription Schema Test Plan",
        ]
      );

    planId =
      plan.rows[0].id;

    const version =
      await db.query(
        `
          INSERT INTO commercial_plan_versions (
            plan_id,
            version,
            effective_from
          )
          VALUES (
            $1,
            1,
            $2
          )
          RETURNING id
        `,
        [
          planId,
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
        ]
      );

    planVersionId =
      version.rows[0].id;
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
          DELETE FROM commercial_plans
          WHERE id = $1
        `,
        [planId]
      );
    }
  });

  it("accepts a valid subscription row", async () => {
    const result =
      await db.query(
        `
          INSERT INTO commercial_subscriptions (
            organization_id,
            plan_id,
            plan_version_id,
            status,
            billing_interval,
            currency,
            amount_minor,
            catalog_snapshot,
            started_at,
            current_period_start,
            current_period_end
          )
          VALUES (
            $1,
            $2,
            $3,
            'active',
            'monthly',
            'PKR',
            499900,
            '{"snapshotVersion":1}'::jsonb,
            $4,
            $4,
            $5
          )
          RETURNING id
        `,
        [
          organizationId,
          planId,
          planVersionId,
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
          new Date(
            "2027-02-01T00:00:00.000Z"
          ),
        ]
      );

    expect(
      result.rows
    ).toHaveLength(1);

    await db.query(
      `
        DELETE FROM commercial_subscriptions
        WHERE id = $1
      `,
      [result.rows[0].id]
    );
  });

  it("rejects a mismatched plan/version pair", async () => {
    const otherPlan =
      await db.query(
        `
          INSERT INTO commercial_plans (
            key,
            name,
            status
          )
          VALUES (
            $1,
            $2,
            'active'
          )
          RETURNING id
        `,
        [
          `subscription-schema-other-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          "Other Plan",
        ]
      );

    const otherPlanId =
      otherPlan.rows[0].id;

    await expect(
      db.query(
        `
          INSERT INTO commercial_subscriptions (
            organization_id,
            plan_id,
            plan_version_id,
            status,
            billing_interval,
            currency,
            amount_minor,
            catalog_snapshot,
            started_at,
            current_period_start,
            current_period_end
          )
          VALUES (
            $1,
            $2,
            $3,
            'active',
            'monthly',
            'PKR',
            1000,
            '{"snapshotVersion":1}'::jsonb,
            $4,
            $4,
            $5
          )
        `,
        [
          organizationId,
          otherPlanId,
          planVersionId,
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
          new Date(
            "2027-02-01T00:00:00.000Z"
          ),
        ]
      )
    ).rejects.toThrow();

    await db.query(
      `
        DELETE FROM commercial_plans
        WHERE id = $1
      `,
      [otherPlanId]
    );
  });

  it("rejects invalid billing periods", async () => {
    await expect(
      db.query(
        `
          INSERT INTO commercial_subscriptions (
            organization_id,
            plan_id,
            plan_version_id,
            status,
            billing_interval,
            currency,
            amount_minor,
            catalog_snapshot,
            started_at,
            current_period_start,
            current_period_end
          )
          VALUES (
            $1,
            $2,
            $3,
            'active',
            'monthly',
            'PKR',
            1000,
            '{"snapshotVersion":1}'::jsonb,
            $4,
            $5,
            $5
          )
        `,
        [
          organizationId,
          planId,
          planVersionId,
          new Date(
            "2027-01-01T00:00:00.000Z"
          ),
          new Date(
            "2027-02-01T00:00:00.000Z"
          ),
        ]
      )
    ).rejects.toThrow();
  });
});
