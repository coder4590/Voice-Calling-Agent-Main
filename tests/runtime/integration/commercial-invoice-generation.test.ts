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

import {
  listCommercialInvoiceLineItems,
} from "../../../src/control-plane/commercial/invoices/line-item-service";

describe(
  "Commercial invoice generation",
  () => {
    const invoiceYear = 2099;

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
            "Commercial Invoice Generation",
            `commercial-invoice-generation-${Date.now()}-${Math.random()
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
            `commercial-invoice-generation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Invoice Generation Plan",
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

      if (organizationId) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationId]
        );
      }
    });

    it(
      "generates an invoice and its subscription line atomically",
      async () => {
        const invoice =
          await createCommercialInvoice({
            organizationId,
            subscriptionId,
            billingPeriodId,
            issuedAt:
              new Date(
                "2099-02-15T00:00:02.000Z"
              ),
          });

        expect(
          invoice.status
        ).toBe("issued");

        expect(
          invoice.currency
        ).toBe("PKR");

        expect(
          invoice.subtotalMinor
        ).toBe(499900);

        expect(
          invoice.totalMinor
        ).toBe(499900);

        const lines =
          await listCommercialInvoiceLineItems(
            organizationId,
            invoice.id
          );

        expect(
          lines
        ).toHaveLength(1);

        expect(
          lines[0].lineNumber
        ).toBe(1);

        expect(
          lines[0].quantity
        ).toBe(1);

        expect(
          lines[0].unitPriceMinor
        ).toBe(499900);

        expect(
          lines[0].lineTotalMinor
        ).toBe(499900);

        expect(
          lines[0].lineTotalMinor
        ).toBe(
          invoice.subtotalMinor
        );

        expect(
          lines[0].lineTotalMinor
        ).toBe(
          invoice.totalMinor
        );

        expect(
          lines.reduce(
            (sum, line) =>
              sum + line.lineTotalMinor,
            0
          )
        ).toBe(
          invoice.subtotalMinor
        );

        expect(
          lines.reduce(
            (sum, line) =>
              sum + line.lineTotalMinor,
            0
          )
        ).toBe(
          invoice.totalMinor
        );

        expect(
          new Set(
            lines.map(
              (line) =>
                line.currency
            )
          ).size
        ).toBe(1);

        expect(
          lines[0].currency
        ).toBe(
          invoice.currency
        );
      }
    );
  }
);
