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

import type {
  CommercialSubscription,
} from "../../../src/control-plane/commercial/subscriptions/types";

import {
  createCommercialBillingPeriod,
  finalizeCommercialBillingPeriod,
  getCurrentCommercialBillingPeriod,
} from "../../../src/control-plane/commercial/billing/service";

import {
  createCommercialInvoice,
} from "../../../src/control-plane/commercial/invoices/service";

import {
  createCommercialCredit,
} from "../../../src/control-plane/commercial/credits/service";

import {
  allocateCommercialCreditToInvoice,
} from "../../../src/control-plane/commercial/credits/allocation-service";

import {
  createCommercialInvoiceAdjustment,
} from "../../../src/control-plane/commercial/invoices/adjustment-service";

import {
  getCommercialInvoicePaymentBalance,
} from "../../../src/control-plane/commercial/payments/balance-service";

describe(
  "Commercial credits and adjustments",
  () => {
    let organizationId: string;
    let planId: string;
    let subscriptionId: string;
    let subscription: CommercialSubscription;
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
            "Commercial Credits Adjustments",
            `commercial-credits-adjustments-${Date.now()}-${Math.random()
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
            `commercial-credits-adjustments-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Credits Adjustments Plan",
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

      await transitionCommercialPlanStatus(
        planId,
        "active"
      );

      subscription =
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
          "Credit/adjustment billing period was not created"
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
              "3199-02-15T00:00:01.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_credit_allocations
          WHERE organization_id = $1
        `,
        [organizationId]
      );

      await db.query(
        `
          DELETE FROM commercial_invoice_adjustments
          WHERE organization_id = $1
        `,
        [organizationId]
      );

      await db.query(
        `
          DELETE FROM commercial_credits
          WHERE organization_id = $1
        `,
        [organizationId]
      );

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
      "creates and allocates a credit",
      async () => {
        const credit =
          await createCommercialCredit({
            organizationId,
            amountMinor:
              25000,
            currency:
              "PKR",
            source:
              "manual_credit",
          });

        expect(
          credit.amountMinor
        ).toBe(25000);

        const allocation =
          await allocateCommercialCreditToInvoice(
            organizationId,
            credit.id,
            invoiceId,
            25000
          );

        expect(
          allocation.amountMinor
        ).toBe(25000);
      }
    );

    it(
      "integrates allocated credits into invoice balance",
      async () => {
        const balance =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          balance?.invoiceTotalMinor
        ).toBe(100000);

        expect(
          balance?.allocatedCreditMinor
        ).toBe(25000);

        expect(
          balance?.outstandingMinor
        ).toBe(75000);

        expect(
          balance?.paymentStatus
        ).toBe("partially_paid");
      }
    );

    it(
      "applies credit and debit adjustments to balance",
      async () => {
        await createCommercialInvoiceAdjustment({
          organizationId,
          invoiceId,
          adjustmentType:
            "credit",
          amountMinor:
            10000,
          reason:
            "Service credit",
        });

        await createCommercialInvoiceAdjustment({
          organizationId,
          invoiceId,
          adjustmentType:
            "debit",
          amountMinor:
            5000,
          reason:
            "Additional usage",
        });

        const balance =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          balance?.allocatedCreditMinor
        ).toBe(25000);

        expect(
          balance?.creditAdjustmentMinor
        ).toBe(10000);

        expect(
          balance?.debitAdjustmentMinor
        ).toBe(5000);

        expect(
          balance?.outstandingMinor
        ).toBe(70000);
      }
    );

    it(
      "rejects credit allocation beyond available credit",
      async () => {
        const credit =
          await createCommercialCredit({
            organizationId,
            amountMinor:
              1000,
            currency:
              "PKR",
            source:
              "manual_credit",
          });

        await expect(
          allocateCommercialCreditToInvoice(
            organizationId,
            credit.id,
            invoiceId,
            1001
          )
        ).rejects.toThrow(
          "Commercial credit allocation exceeds available credit"
        );
      }
    );

    it(
      "rejects adjustment on non-issued invoices",
      async () => {
        const draftPeriod =
          await createCommercialBillingPeriod({
            ...subscription,

            currentPeriodStart:
              new Date(
                "3199-01-01T00:00:00.000Z"
              ),

            currentPeriodEnd:
              new Date(
                "3199-02-01T00:00:00.000Z"
              ),
          });

        const draftBillingPeriodId =
          draftPeriod.id;

        const draft =
          await db.query(
            `
              INSERT INTO commercial_invoices (
                organization_id,
                subscription_id,
                billing_period_id,
                invoice_number,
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
                $6,
                $6,
                'draft'
              )
              RETURNING id
            `,
            [
              organizationId,
              subscriptionId,
              draftBillingPeriodId,
              `DRAFT-${Date.now()}`,
              "PKR",
              100000,
            ]
          );

        const draftId =
          draft.rows[0].id;

        await expect(
          createCommercialInvoiceAdjustment({
            organizationId,
            invoiceId:
              draftId,
            adjustmentType:
              "credit",
            amountMinor:
              1000,
            reason:
              "Draft adjustment",
          })
        ).rejects.toThrow(
          "Commercial invoice adjustment requires an issued invoice"
        );

        await db.query(
          `
            DELETE FROM commercial_invoices
            WHERE id = $1
          `,
          [draftId]
        );
      }
    );
  }
);
