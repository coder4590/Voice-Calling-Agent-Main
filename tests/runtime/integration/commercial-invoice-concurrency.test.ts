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
  transitionCommercialPlanStatus,
} from "../../../src/control-plane/commercial/catalog/service";

import {
  createCommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/service";

import {
  getCurrentCommercialBillingPeriod,
  finalizeCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

import {
  createCommercialInvoice,
} from "../../../src/control-plane/commercial/invoices/service";

describe(
  "Commercial invoice concurrency",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;
    let billingPeriodId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      await db.query(
        `
          DELETE FROM commercial_invoice_number_counters
          WHERE invoice_year = $1
        `,
        [2199]
      );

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
            "Invoice Concurrency",
            `invoice-concurrency-${Date.now()}-${Math.random()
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
            `invoice-concurrency-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Invoice Concurrency Plan",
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
          499900,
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

      const period =
        await getCurrentCommercialBillingPeriod(
          organizationId,
          subscriptionId
        );

      if (!period) {
        throw new Error(
          "Billing period was not created"
        );
      }

      const finalized =
        await finalizeCommercialBillingPeriod(
          organizationId,
          subscriptionId,
          period.id,
          new Date(
            "2027-02-15T00:00:01.000Z"
          )
        );

      billingPeriodId =
        finalized.id;
    });

    afterAll(async () => {
      if (organizationId) {
        await db.query(
          `
            ALTER TABLE commercial_invoice_line_items
            DISABLE TRIGGER
              trg_protect_issued_commercial_invoice_line_items
          `
        );

        try {
          await db.query(
            `
              DELETE FROM commercial_invoice_line_items
              WHERE invoice_id IN (
                SELECT id
                FROM commercial_invoices
                WHERE organization_id = $1
              )
            `,
            [organizationId]
          );
        } finally {
          await db.query(
            `
              ALTER TABLE commercial_invoice_line_items
              ENABLE TRIGGER
                trg_protect_issued_commercial_invoice_line_items
            `
          );
        }

        await db.query(
          `
            DELETE FROM commercial_invoices
            WHERE organization_id = $1
          `,
          [organizationId]
        );

        await db.query(
          `
            DELETE FROM commercial_billing_periods
            WHERE organization_id = $1
          `,
          [organizationId]
        );

        await db.query(
          `
            DELETE FROM commercial_subscriptions
            WHERE organization_id = $1
          `,
          [organizationId]
        );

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
    });

    it(
      "allows exactly one invoice under a concurrent race",
      async () => {
        const results =
          await Promise.allSettled([
            createCommercialInvoice({
              organizationId,
              subscriptionId,
              billingPeriodId,
              issuedAt:
                new Date(
                  "2199-02-15T00:00:01.000Z"
                ),
            }),

            createCommercialInvoice({
              organizationId,
              subscriptionId,
              billingPeriodId,
              issuedAt:
                new Date(
                  "2199-02-15T00:00:02.000Z"
                ),
            }),
          ]);

        const fulfilled =
          results.filter(
            (result) =>
              result.status ===
              "fulfilled"
          );

        const rejected =
          results.filter(
            (result) =>
              result.status ===
              "rejected"
          );

        expect(
          fulfilled
        ).toHaveLength(1);

        expect(
          rejected
        ).toHaveLength(1);

        expect(
          rejected[0].reason
        ).toMatchObject({
          message:
            "Commercial invoice already exists for billing period",
        });

        const invoices =
          await db.query(
            `
              SELECT
                id,
                invoice_number
              FROM commercial_invoices
              WHERE billing_period_id = $1
            `,
            [billingPeriodId]
          );

        expect(
          invoices.rows
        ).toHaveLength(1);

        expect(
          invoices.rows[0].invoice_number
        ).toMatch(
          /^INV-2199-\d{6}$/
        );

        const counter =
          await db.query(
            `
              SELECT last_number
              FROM commercial_invoice_number_counters
              WHERE invoice_year = $1
            `,
            [2199]
          );

        expect(
          counter.rows[0].last_number
        ).toBe("1");
      }
    );
  }
);
