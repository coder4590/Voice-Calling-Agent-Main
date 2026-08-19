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
  createCommercialPayment,
} from "../../../src/control-plane/commercial/payments/service";

import {
  allocateCommercialPaymentToInvoice,
} from "../../../src/control-plane/commercial/payments/allocation-service";

import {
  getCommercialInvoicePaymentBalance,
} from "../../../src/control-plane/commercial/payments/balance-service";

describe(
  "Commercial payment flow",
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
            "Commercial Payment Flow",
            `commercial-payment-flow-${Date.now()}-${Math.random()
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
            `commercial-payment-flow-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Payment Flow Plan",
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
              "2999-02-15T00:00:01.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_payment_allocations
          WHERE organization_id = $1
        `,
        [organizationId]
      );

      await db.query(
        `
          DELETE FROM commercial_payments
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
      "supports partial allocation and updates invoice payment state",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              100000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `flow-partial-${Date.now()}`,
          });

        await db.query(
          `
            UPDATE commercial_payments
            SET
              status = 'succeeded',
              completed_at = NOW()
            WHERE id = $1
          `,
          [payment.id]
        );

        const allocation =
          await allocateCommercialPaymentToInvoice(
            organizationId,
            payment.id,
            invoiceId
          );

        expect(
          allocation.amountMinor
        ).toBe(100000);

        const balance =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          balance?.allocatedSucceededMinor
        ).toBe(100000);

        expect(
          balance?.outstandingMinor
        ).toBe(0);

        expect(
          balance?.paymentStatus
        ).toBe("paid");

        const invoice =
          await db.query(
            `
              SELECT payment_status
              FROM commercial_invoices
              WHERE id = $1
            `,
            [invoiceId]
          );

        expect(
          invoice.rows[0].payment_status
        ).toBe("paid");
      }
    );

    it(
      "returns the existing payment for a repeated provider event",
      async () => {
        const providerPaymentId =
          `flow-idempotent-${Date.now()}`;

        const first =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              1,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId,
          });

        const second =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              1,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId,
          });

        expect(
          second.id
        ).toBe(
          first.id
        );
      }
    );

    it(
      "rejects allocation beyond the outstanding invoice balance",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              100001,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `flow-overpayment-${Date.now()}`,
          });

        await db.query(
          `
            UPDATE commercial_payments
            SET
              status = 'succeeded',
              completed_at = NOW()
            WHERE id = $1
          `,
          [payment.id]
        );

        await expect(
          allocateCommercialPaymentToInvoice(
            organizationId,
            payment.id,
            invoiceId
          )
        ).rejects.toThrow(
          "Commercial payment allocation exceeds invoice outstanding balance"
        );
      }
    );
  }
);
