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
  finalizeCommercialBillingPeriod,
  getCurrentCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

import {
  createCommercialInvoice,
} from "../../../src/control-plane/commercial/invoices/service";

describe(
  "Commercial invoice total semantics",
  () => {
    const invoiceYear = 2399;

    let organizationId: string;
    let planId: string;
    let versionId: string;
    let subscriptionId: string;
    let billingPeriodId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      await db.query(
        `
          DELETE FROM commercial_invoice_number_counters
          WHERE invoice_year = $1
        `,
        [invoiceYear]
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
            "Commercial Invoice Totals",
            `commercial-invoice-totals-${Date.now()}-${Math.random()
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
            `commercial-invoice-totals-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Invoice Totals Plan",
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

      versionId =
        version.id;

      await createCommercialPrice({
        planVersionId:
          versionId,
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
          DELETE FROM commercial_invoice_number_counters
          WHERE invoice_year = $1
        `,
        [invoiceYear]
      );

      await db.query(
        `
          DELETE FROM commercial_prices
          WHERE plan_version_id = $1
        `,
        [versionId]
      );

      await db.query(
        `
          DELETE FROM commercial_plan_versions
          WHERE id = $1
        `,
        [versionId]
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
          WHERE id = $1
        `,
        [organizationId]
      );
    });

    it(
      "accepts a schema-valid invoice whose totals equal its line total",
      async () => {
        const invoice =
          await createCommercialInvoice({
            organizationId,
            subscriptionId,
            billingPeriodId,
            issuedAt:
              new Date(
                "2399-02-15T00:00:01.000Z"
              ),
          });

        expect(
          invoice.subtotalMinor
        ).toBe(499900);

        expect(
          invoice.totalMinor
        ).toBe(499900);

        const totals =
          await db.query(
            `
              SELECT
                i.subtotal_minor,
                i.total_minor,
                COALESCE(
                  SUM(
                    li.line_total_minor
                  ),
                  0
                ) AS line_total
              FROM commercial_invoices i
              LEFT JOIN commercial_invoice_line_items li
                ON li.invoice_id = i.id
              WHERE i.id = $1
                AND i.organization_id = $2
              GROUP BY
                i.id,
                i.subtotal_minor,
                i.total_minor
            `,
            [
              invoice.id,
              organizationId,
            ]
          );

        expect(
          totals.rows
        ).toHaveLength(1);

        expect(
          Number(
            totals.rows[0].subtotal_minor
          )
        ).toBe(499900);

        expect(
          Number(
            totals.rows[0].total_minor
          )
        ).toBe(499900);

        expect(
          Number(
            totals.rows[0].line_total
          )
        ).toBe(499900);
      }
    );
  }
);
