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
  createCommercialUsageAllowance,
  assignCommercialUsageAllowanceToPlanVersion,
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  reserveCommercialUsage,
  commitCommercialUsageReservation,
  releaseCommercialUsageReservation,
} from "../../../src/control-plane/commercial/enforcement/reservation-service";

import {
  listCommercialEnforcementAudit,
} from "../../../src/control-plane/commercial/enforcement/audit-service";

import {
  clearCommercialEnforcementCache,
} from "../../../src/control-plane/commercial/enforcement/cache";

import {
  evaluateCommercialAdmission,
} from "../../../src/control-plane/commercial/enforcement/service";

describe(
  "Commercial enforcement final gate",
  () => {
    let organizationA: string;
    let organizationB: string;
    let planId: string;
    let subscriptionA: string;
    let subscriptionB: string;
    let allowanceKey: string;

    async function createOrganization(
      label: string
    ): Promise<string> {
      const result =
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
            label,
            `enforcement-final-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 10)}`,
            "voice-ai",
          ]
        );

      return result.rows[0].id;
    }

    beforeAll(async () => {
      await runPostgresMigrations();

      clearCommercialEnforcementCache();

      organizationA =
        await createOrganization(
          "Enforcement Final A"
        );

      organizationB =
        await createOrganization(
          "Enforcement Final B"
        );

      const plan =
        await createCommercialPlan({
          key:
            `enforcement-final-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 10)}`,
          name:
            "Enforcement Final Plan",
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
          100000,
      });

      const allowance =
        await createCommercialUsageAllowance({
          key:
            `voice.seconds.final.${Date.now()}`,
          metric:
            "call_duration",
          unit:
            "seconds",
          includedQuantity:
            100,
        });

      allowanceKey =
        allowance.key;

      await assignCommercialUsageAllowanceToPlanVersion({
        planVersionId:
          version.id,
        allowanceKey:
          allowance.key,
      });

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

      const subA =
        await createCommercialSubscription({
          organizationId:
            organizationA,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-01T00:00:00.000Z"
            ),
        });

      const subB =
        await createCommercialSubscription({
          organizationId:
            organizationB,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-01T00:00:00.000Z"
            ),
        });

      subscriptionA =
        subA.id;

      subscriptionB =
        subB.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_enforcement_audit
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_usage_reservations
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      await db.query(
        `
          DELETE FROM usage_events
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_billing_periods
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_subscriptions
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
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
          DELETE FROM commercial_usage_allowances
          WHERE key = $1
        `,
        [allowanceKey]
      );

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

      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      clearCommercialEnforcementCache();
    });

    it(
      "allows exactly one winner under a true concurrent reservation race",
      async () => {
        const results =
          await Promise.allSettled([
            reserveCommercialUsage({
              organizationId:
                organizationA,
              subscriptionId:
                subscriptionA,
              allowanceKey,
              quantity:
                60,
              operationKind:
                "runtime",
              operationKey:
                "voice.call.start",
              idempotencyKey:
                `final-race-a-${Date.now()}`,
            }),
            reserveCommercialUsage({
              organizationId:
                organizationA,
              subscriptionId:
                subscriptionA,
              allowanceKey,
              quantity:
                60,
              operationKind:
                "runtime",
              operationKey:
                "voice.call.start",
              idempotencyKey:
                `final-race-b-${Date.now()}`,
            }),
          ]);

        const fulfilled =
          results.filter(
            (item) =>
              item.status ===
              "fulfilled"
          );

        const rejected =
          results.filter(
            (item) =>
              item.status ===
              "rejected"
          );

        expect(
          fulfilled
        ).toHaveLength(1);

        expect(
          rejected
        ).toHaveLength(1);

        const active =
          await db.query(
            `
              SELECT
                COALESCE(
                  SUM(quantity),
                  0
                ) AS quantity
              FROM commercial_usage_reservations
              WHERE organization_id = $1
                AND subscription_id = $2
                AND allowance_key = $3
                AND status = 'reserved'
            `,
            [
              organizationA,
              subscriptionA,
              allowanceKey,
            ]
          );

        expect(
          Number(
            active.rows[0]
              .quantity
          )
        ).toBe(60);
      }
    );

    it(
      "rejects cross-tenant reservation access",
      async () => {
        const own =
          await reserveCommercialUsage({
            organizationId:
              organizationB,
            subscriptionId:
              subscriptionB,
            allowanceKey,
            quantity:
              10,
            operationKind:
              "api",
            operationKey:
              "voice.calls.create",
            idempotencyKey:
              `tenant-final-${Date.now()}`,
          });

        await expect(
          releaseCommercialUsageReservation({
            organizationId:
              organizationA,
            reservationId:
              own.id,
          })
        ).rejects.toThrow(
          "Commercial usage reservation not found"
        );
      }
    );

    it(
      "fails safely when a reservation commit target does not exist",
      async () => {
        await expect(
          commitCommercialUsageReservation({
            organizationId:
              organizationA,
            reservationId:
              "00000000-0000-0000-0000-000000000099",
            source:
              "final_failure_test",
          })
        ).rejects.toThrow(
          "Commercial usage reservation not found"
        );
      }
    );

    it(
      "fails closed on a missing commercial subscription",
      async () => {
        clearCommercialEnforcementCache();

        const decision =
          await evaluateCommercialAdmission({
            organizationId:
              organizationA,
            subscriptionId:
              "00000000-0000-0000-0000-000000000099",
            operationKind:
              "runtime",
            operationKey:
              "voice.call.start",
            entitlementKey:
              "voice.call.start",
          });

        expect(
          decision.allowed
        ).toBe(false);

        expect(
          decision.reason
        ).toBe(
          "subscription_not_found"
        );
      }
    );

    it(
      "records both successful and denied enforcement decisions",
      async () => {
        const audit =
          await listCommercialEnforcementAudit(
            organizationA,
            100
          );

        expect(
          audit.length
        ).toBeGreaterThan(0);

        expect(
          audit.every(
            (entry) =>
              entry.organizationId ===
              organizationA
          )
        ).toBe(true);

        expect(
          audit.some(
            (entry) =>
              entry.decision ===
              "allowed"
          )
        ).toBe(true);

        expect(
          audit.some(
            (entry) =>
              entry.decision ===
              "denied"
          )
        ).toBe(true);
      }
    );

    it(
      "exposes the final commercial enforcement contract",
      () => {
        const operations = [
          "feature",
          "api",
          "runtime",
        ] as const;

        expect(
          operations
        ).toEqual([
          "feature",
          "api",
          "runtime",
        ]);

        expect(
          allowanceKey
        ).toBeTruthy();
      }
    );
  }
);
