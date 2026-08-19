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
  createCommercialPaymentRefund,
} from "../../../src/control-plane/commercial/payments/refund-service";

import {
  getCommercialInvoicePaymentBalance,
} from "../../../src/control-plane/commercial/payments/balance-service";

describe(
  "Commercial payment refunds",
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
            "Commercial Payment Refunds",
            `commercial-payment-refunds-${Date.now()}-${Math.random()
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
            `commercial-payment-refunds-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Payment Refunds Plan",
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
          "Refund billing period was not created"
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
              "3299-02-15T00:00:01.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_payment_refunds
          WHERE organization_id = $1
        `,
        [organizationId]
      );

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
      "refunds a successful payment and restores invoice balance",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              50000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `refund-payment-${Date.now()}`,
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

        await allocateCommercialPaymentToInvoice(
          organizationId,
          payment.id,
          invoiceId
        );

        const beforeRefund =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          beforeRefund?.outstandingMinor
        ).toBe(50000);

        const refund =
          await createCommercialPaymentRefund({
            organizationId,
            paymentId:
              payment.id,
            amountMinor:
              50000,
            currency:
              "PKR",
            provider:
              "manual",
            providerRefundId:
              `refund-${Date.now()}`,
            reason:
              "Customer refund",
          });

        expect(
          refund.amountMinor
        ).toBe(50000);

        const paymentState =
          await db.query(
            `
              SELECT status
              FROM commercial_payments
              WHERE id = $1
            `,
            [payment.id]
          );

        expect(
          paymentState.rows[0].status
        ).toBe("refunded");

        const afterRefund =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          afterRefund?.allocatedSucceededMinor
        ).toBe(0);

        expect(
          afterRefund?.outstandingMinor
        ).toBe(100000);
      }
    );

    it(
      "supports a partial refund without marking the payment fully refunded",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              20000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `partial-refund-payment-${Date.now()}`,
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

        await allocateCommercialPaymentToInvoice(
          organizationId,
          payment.id,
          invoiceId
        );

        await createCommercialPaymentRefund({
          organizationId,
          paymentId:
            payment.id,
          amountMinor:
            5000,
          currency:
            "PKR",
          provider:
            "manual",
          providerRefundId:
            `partial-refund-${Date.now()}`,
        });

        const paymentState =
          await db.query(
            `
              SELECT status
              FROM commercial_payments
              WHERE id = $1
            `,
            [payment.id]
          );

        expect(
          paymentState.rows[0].status
        ).toBe("succeeded");

        const balance =
          await getCommercialInvoicePaymentBalance(
            organizationId,
            invoiceId
          );

        expect(
          balance?.allocatedSucceededMinor
        ).toBe(15000);
      }
    );

    it(
      "is idempotent for a repeated refund provider event",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              10000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `idempotent-refund-payment-${Date.now()}`,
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

        const providerRefundId =
          `idempotent-refund-${Date.now()}`;

        const first =
          await createCommercialPaymentRefund({
            organizationId,
            paymentId:
              payment.id,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerRefundId,
          });

        const second =
          await createCommercialPaymentRefund({
            organizationId,
            paymentId:
              payment.id,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerRefundId,
          });

        expect(
          second.id
        ).toBe(
          first.id
        );

        const count =
          await db.query(
            `
              SELECT COUNT(*) AS count
              FROM commercial_payment_refunds
              WHERE provider = $1
                AND provider_refund_id = $2
            `,
            [
              "manual",
              providerRefundId,
            ]
          );

        expect(
          Number(
            count.rows[0].count
          )
        ).toBe(1);
      }
    );

    it(
      "rejects refunding more than the remaining refundable amount",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              5000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `over-refund-payment-${Date.now()}`,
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
          createCommercialPaymentRefund({
            organizationId,
            paymentId:
              payment.id,
            amountMinor:
              5001,
            currency:
              "PKR",
            provider:
              "manual",
            providerRefundId:
              `over-refund-${Date.now()}`,
          })
        ).rejects.toThrow(
          "Commercial payment refund exceeds refundable amount"
        );
      }
    );
  }
);
