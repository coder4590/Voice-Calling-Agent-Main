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
  reconcileCommercialInvoice,
} from "../../../src/control-plane/commercial/invoices/reconciliation-service";

describe(
  "Commercial invoice reconciliation",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;
    let billingPeriodId: string;
    let invoiceId: string;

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
            "Invoice Reconciliation",
            `invoice-reconciliation-${Date.now()}-${Math.random()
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
            `invoice-reconciliation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Invoice Reconciliation Plan",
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

      const invoice =
        await createCommercialInvoice({
          organizationId,
          subscriptionId,
          billingPeriodId,
          issuedAt:
            new Date(
              "2799-02-15T00:00:01.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(`
        ALTER TABLE commercial_invoice_line_items
        DISABLE TRIGGER
          trg_protect_issued_commercial_invoice_line_items
      `);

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
        await db.query(`
          ALTER TABLE commercial_invoice_line_items
          ENABLE TRIGGER
            trg_protect_issued_commercial_invoice_line_items
        `);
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
          WHERE id = $1
        `,
        [organizationId]
      );
    });

    it(
      "matches the issued invoice to its finalized billing period",
      async () => {
        const reconciliation =
          await reconcileCommercialInvoice(
            organizationId,
            invoiceId
          );

        expect(
          reconciliation
        ).not.toBeNull();

        expect(
          reconciliation?.matched
        ).toBe(true);

        expect(
          reconciliation?.billingPeriodId
        ).toBe(billingPeriodId);

        expect(
          reconciliation?.subscriptionId
        ).toBe(subscriptionId);

        expect(
          reconciliation?.billingPeriodAmountMinor
        ).toBe(499900);

        expect(
          reconciliation?.invoiceSubtotalMinor
        ).toBe(499900);

        expect(
          reconciliation?.invoiceTotalMinor
        ).toBe(499900);

        expect(
          reconciliation?.lineItemsTotalMinor
        ).toBe(499900);

        expect(
          reconciliation?.currencyMatched
        ).toBe(true);

        expect(
          reconciliation?.totalsMatched
        ).toBe(true);
      }
    );
  }
);
