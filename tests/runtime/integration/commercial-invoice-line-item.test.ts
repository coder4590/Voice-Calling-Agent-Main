import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createCommercialInvoiceLineItem,
} from "../../../src/control-plane/commercial/invoices/line-item-service";

describe(
  "Commercial invoice line items",
  () => {
    beforeAll(async () => {
      await runPostgresMigrations();
    });

    it(
      "creates a mathematically consistent subscription line",
      async () => {
        const organization =
          await db.query(
            `
              INSERT INTO organizations (
                name,
                slug,
                industry
              )
              VALUES ($1, $2, $3)
              RETURNING id
            `,
            [
              "Invoice Line Test",
              `invoice-line-test-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "voice-ai",
            ]
          );

        const organizationId =
          organization.rows[0].id;

        const plan =
          await db.query(
            `
              INSERT INTO commercial_plans (
                key,
                name,
                visibility,
                status
              )
              VALUES (
                $1,
                $2,
                'public',
                'active'
              )
              RETURNING id
            `,
            [
              `invoice-line-plan-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              "Invoice Line Plan",
            ]
          );

        const planId =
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

        const versionId =
          version.rows[0].id;

        await db.query(
          `
            INSERT INTO commercial_prices (
              plan_version_id,
              currency,
              billing_interval,
              amount_minor
            )
            VALUES (
              $1,
              'PKR',
              'monthly',
              499900
            )
          `,
          [versionId]
        );

        const subscription =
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
                '{}'::jsonb,
                $4,
                $4,
                $5
              )
              RETURNING id
            `,
            [
              organizationId,
              planId,
              versionId,
              new Date(
                "2027-01-15T00:00:00.000Z"
              ),
              new Date(
                "2027-02-15T00:00:00.000Z"
              ),
            ]
          );

        const subscriptionId =
          subscription.rows[0].id;

        const period =
          await db.query(
            `
              INSERT INTO commercial_billing_periods (
                organization_id,
                subscription_id,
                plan_id,
                plan_version_id,
                period_start,
                period_end,
                billing_interval,
                currency,
                amount_minor,
                catalog_snapshot,
                status,
                finalized_at
              )
              VALUES (
                $1,
                $2,
                $3,
                $4,
                $5,
                $6,
                'monthly',
                'PKR',
                499900,
                '{}'::jsonb,
                'finalized',
                $7
              )
              RETURNING id
            `,
            [
              organizationId,
              subscriptionId,
              planId,
              versionId,
              new Date(
                "2027-01-15T00:00:00.000Z"
              ),
              new Date(
                "2027-02-15T00:00:00.000Z"
              ),
              new Date(
                "2027-02-15T00:00:01.000Z"
              ),
            ]
          );

        const invoice =
          await db.query(
            `
              INSERT INTO commercial_invoices (
                organization_id,
                subscription_id,
                billing_period_id,
                invoice_number,
                issued_at,
                currency,
                subtotal_minor,
                total_minor,
                status
              )
              VALUES (
                $1,
                $2,
                $3,
                $4,
                $5,
                'PKR',
                499900,
                499900,
                'issued'
              )
              RETURNING id
            `,
            [
              organizationId,
              subscriptionId,
              period.rows[0].id,
              `TEST-LINE-${Date.now()}-${Math.random()
                .toString(36)
                .slice(2, 8)}`,
              new Date(
                "2027-02-15T00:00:02.000Z"
              ),
            ]
          );

        const client =
          await db.connect();

        try {
          const line =
            await createCommercialInvoiceLineItem(
              client,
              {
                invoiceId:
                  invoice.rows[0].id,
                lineNumber:
                  1,
                description:
                  "Voice AI subscription — monthly",
                quantity:
                  1,
                unitPriceMinor:
                  499900,
                lineTotalMinor:
                  499900,
                currency:
                  "PKR",
              }
            );

          expect(
            line.quantity
          ).toBe(1);

          expect(
            line.unitPriceMinor
          ).toBe(499900);

          expect(
            line.lineTotalMinor
          ).toBe(499900);

          expect(
            line.currency
          ).toBe("PKR");
        } finally {
          client.release();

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
              WHERE invoice_id = $1
            `,
            [invoice.rows[0].id]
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
              WHERE id = $1
            `,
            [invoice.rows[0].id]
          );

          await db.query(
            `
              DELETE FROM organizations
              WHERE id = $1
            `,
            [organizationId]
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
        }
      }
    );
  }
);
