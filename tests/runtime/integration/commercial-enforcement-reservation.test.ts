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
  getCommercialUsageReservation,
} from "../../../src/control-plane/commercial/enforcement/reservation-service";

import {
  listCommercialEnforcementAudit,
} from "../../../src/control-plane/commercial/enforcement/audit-service";

describe(
  "Commercial enforcement reservations",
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
            `enforcement-reservation-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 10)}`,
            "voice-ai",
          ]
        );

      return result.rows[0].id;
    }

    beforeAll(async () => {
      await runPostgresMigrations();

      organizationA =
        await createOrganization(
          "Reservation A"
        );

      organizationB =
        await createOrganization(
          "Reservation B"
        );

      const plan =
        await createCommercialPlan({
          key:
            `reservation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 10)}`,
          name:
            "Reservation Plan",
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
            `voice.seconds.${Date.now()}`,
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
    });

    it(
      "reserves capacity atomically",
      async () => {
        const reservation =
          await reserveCommercialUsage({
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
              `reservation-basic-${Date.now()}`,
          });

        expect(
          reservation.status
        ).toBe("reserved");

        expect(
          reservation.quantity
        ).toBe(60);

        const loaded =
          await getCommercialUsageReservation(
            organizationA,
            reservation.id
          );

        expect(
          loaded?.id
        ).toBe(
          reservation.id
        );
      }
    );

    it(
      "does not allow concurrent reservations to exceed the allowance",
      async () => {
        const idempotencyA =
          `race-a-${Date.now()}`;

        const idempotencyB =
          `race-b-${Date.now()}`;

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
                idempotencyA,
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
                idempotencyB,
            }),
          ]);

        const fulfilled =
          results.filter(
            (
              item
            ) =>
              item.status ===
              "fulfilled"
          );

        expect(
          fulfilled
        ).toHaveLength(0);
      }
    );

    it(
      "allows a reservation to be released and capacity reused",
      async () => {
        const first =
          await reserveCommercialUsage({
            organizationId:
              organizationB,
            subscriptionId:
              subscriptionB,
            allowanceKey,
            quantity:
              80,
            operationKind:
              "api",
            operationKey:
              "voice.calls.create",
            idempotencyKey:
              `release-a-${Date.now()}`,
          });

        const released =
          await releaseCommercialUsageReservation({
            organizationId:
              organizationB,
            reservationId:
              first.id,
            reason:
              "Operation canceled",
          });

        expect(
          released.status
        ).toBe("released");

        const second =
          await reserveCommercialUsage({
            organizationId:
              organizationB,
            subscriptionId:
              subscriptionB,
            allowanceKey,
            quantity:
              80,
            operationKind:
              "api",
            operationKey:
              "voice.calls.create",
            idempotencyKey:
              `release-b-${Date.now()}`,
          });

        expect(
          second.status
        ).toBe("reserved");
      }
    );

    it(
      "commits usage atomically with the reservation",
      async () => {
        const reservation =
          await reserveCommercialUsage({
            organizationId:
              organizationB,
            subscriptionId:
              subscriptionB,
            allowanceKey,
            quantity:
              10,
            operationKind:
              "runtime",
            operationKey:
              "voice.call.start",
            idempotencyKey:
              `commit-${Date.now()}`,
          });

        const committed =
          await commitCommercialUsageReservation({
            organizationId:
              organizationB,
            reservationId:
              reservation.id,
            source:
              "commercial_enforcement_test",
          });

        expect(
          committed.status
        ).toBe("committed");

        const usage =
          await db.query(
            `
              SELECT
                quantity
              FROM usage_events
              WHERE organization_id = $1
                AND idempotency_key = $2
            `,
            [
              organizationB,
              `commercial-reservation:${reservation.id}`,
            ]
          );

        expect(
          usage.rows
        ).toHaveLength(1);

        expect(
          Number(
            usage.rows[0]
              .quantity
          )
        ).toBe(10);
      }
    );

    it(
      "keeps enforcement audit tenant-scoped",
      async () => {
        const auditA =
          await listCommercialEnforcementAudit(
            organizationA
          );

        const auditB =
          await listCommercialEnforcementAudit(
            organizationB
          );

        expect(
          auditA.every(
            (entry) =>
              entry.organizationId ===
              organizationA
          )
        ).toBe(true);

        expect(
          auditB.every(
            (entry) =>
              entry.organizationId ===
              organizationB
          )
        ).toBe(true);
      }
    );
  }
);
