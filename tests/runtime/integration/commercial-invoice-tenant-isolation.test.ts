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
  getCommercialInvoice,
} from "../../../src/control-plane/commercial/invoices/service";

import {
  listCommercialInvoiceLineItems,
} from "../../../src/control-plane/commercial/invoices/line-item-service";

describe(
  "Commercial invoice tenant isolation",
  () => {
    let organizationA: string;
    let organizationB: string;
    let planId: string;
    let subscriptionAId: string;
    let billingPeriodAId: string;
    let invoiceAId: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      const organizations =
        await db.query(
          `
            INSERT INTO organizations (
              name,
              slug,
              industry
            )
            VALUES
              ($1, $2, $3),
              ($4, $5, $6)
            RETURNING id, slug
          `,
          [
            "Invoice Tenant A",
            `invoice-tenant-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
            "Invoice Tenant B",
            `invoice-tenant-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationA =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "invoice-tenant-a-"
            )
        ).id;

      organizationB =
        organizations.rows.find(
          (row) =>
            row.slug.startsWith(
              "invoice-tenant-b-"
            )
        ).id;

      const plan =
        await createCommercialPlan({
          key:
            `invoice-tenant-isolation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Invoice Tenant Isolation Plan",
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
          organizationId:
            organizationA,
          planId,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-15T00:00:00.000Z"
            ),
        });

      subscriptionAId =
        subscription.id;

      const period =
        await getCurrentCommercialBillingPeriod(
          organizationA,
          subscriptionAId
        );

      if (!period) {
        throw new Error(
          "Owner billing period was not created"
        );
      }

      const finalized =
        await finalizeCommercialBillingPeriod(
          organizationA,
          subscriptionAId,
          period.id,
          new Date(
            "2027-02-15T00:00:01.000Z"
          )
        );

      billingPeriodAId =
        finalized.id;

      const invoice =
        await createCommercialInvoice({
          organizationId:
            organizationA,
          subscriptionId:
            subscriptionAId,
          billingPeriodId:
            billingPeriodAId,
          issuedAt:
            new Date(
              "2099-02-15T00:00:02.000Z"
            ),
        });

      invoiceAId =
        invoice.id;
    });

    afterAll(async () => {
      if (organizationA) {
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
            [organizationA]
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
          [organizationA]
        );

        await db.query(
          `
            DELETE FROM commercial_billing_periods
            WHERE organization_id = $1
          `,
          [organizationA]
        );

        await db.query(
          `
            DELETE FROM commercial_subscriptions
            WHERE organization_id = $1
          `,
          [organizationA]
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

      if (organizationA || organizationB) {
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
      }
    });

    it(
      "allows the owning organization to read its invoice",
      async () => {
        const invoice =
          await getCommercialInvoice(
            organizationA,
            invoiceAId
          );

        expect(invoice).not.toBeNull();

        expect(
          invoice?.organizationId
        ).toBe(organizationA);
      }
    );

    it(
      "rejects cross-tenant invoice reads",
      async () => {
        const invoice =
          await getCommercialInvoice(
            organizationB,
            invoiceAId
          );

        expect(invoice).toBeNull();
      }
    );

    it(
      "rejects cross-tenant line-item reads",
      async () => {
        const lines =
          await listCommercialInvoiceLineItems(
            organizationB,
            invoiceAId
          );

        expect(lines).toEqual([]);
      }
    );

    it(
      "rejects cross-tenant invoice creation against another organization's billing period",
      async () => {
        await expect(
          createCommercialInvoice({
            organizationId:
              organizationB,
            subscriptionId:
              subscriptionAId,
            billingPeriodId:
              billingPeriodAId,
            issuedAt:
              new Date(
                "2099-02-15T00:00:03.000Z"
              ),
          })
        ).rejects.toThrow(
          "Commercial billing period not found"
        );
      }
    );
  }
);
