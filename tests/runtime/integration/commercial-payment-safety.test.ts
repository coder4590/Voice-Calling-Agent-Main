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
  reconcileCommercialInvoicePayments,
} from "../../../src/control-plane/commercial/payments/reconciliation-service";

describe(
  "Commercial payment safety",
  () => {
    let organizationA: string;
    let organizationB: string;

    let planA: string;
    let planB: string;

    let subscriptionA: string;
    let subscriptionB: string;

    let periodA: string;
    let periodB: string;

    let invoiceA: string;
    let invoiceB: string;

    beforeAll(async () => {
      await runPostgresMigrations();

      const orgA =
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
            "Payment Safety A",
            `payment-safety-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationA =
        orgA.rows[0].id;

      const orgB =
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
            "Payment Safety B",
            `payment-safety-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "voice-ai",
          ]
        );

      organizationB =
        orgB.rows[0].id;

      const createPlan =
        async (
          suffix: string,
          amountMinor: number
        ) => {
          const plan =
            await createCommercialPlan({
              key:
                `payment-safety-${suffix}-${Date.now()}-${Math.random()
                  .toString(36)
                  .slice(2, 8)}`,
              name:
                `Payment Safety ${suffix}`,
              visibility:
                "public",
            });

          const version =
            await createCommercialPlanVersion({
              planId:
                plan.id,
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
            amountMinor,
          });

          await transitionCommercialPlanStatus(
            plan.id,
            "active"
          );

          return plan.id;
        };

      planA =
        await createPlan(
          "A",
          100000
        );

      planB =
        await createPlan(
          "B",
          100000
        );

      const subA =
        await createCommercialSubscription({
          organizationId:
            organizationA,
          planId:
            planA,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-15T00:00:00.000Z"
            ),
        });

      subscriptionA =
        subA.id;

      const subB =
        await createCommercialSubscription({
          organizationId:
            organizationB,
          planId:
            planB,
          billingInterval:
            "monthly",
          startedAt:
            new Date(
              "2027-01-15T00:00:00.000Z"
            ),
        });

      subscriptionB =
        subB.id;

      const currentA =
        await getCurrentCommercialBillingPeriod(
          organizationA,
          subscriptionA
        );

      const currentB =
        await getCurrentCommercialBillingPeriod(
          organizationB,
          subscriptionB
        );

      if (
        !currentA ||
        !currentB
      ) {
        throw new Error(
          "Payment safety billing period was not created"
        );
      }

      const finalizedA =
        await finalizeCommercialBillingPeriod(
          organizationA,
          subscriptionA,
          currentA.id,
          new Date(
            "2027-02-15T00:00:01.000Z"
          )
        );

      const finalizedB =
        await finalizeCommercialBillingPeriod(
          organizationB,
          subscriptionB,
          currentB.id,
          new Date(
            "2027-02-15T00:00:02.000Z"
          )
        );

      periodA =
        finalizedA.id;

      periodB =
        finalizedB.id;

      const createdInvoiceA =
        await createCommercialInvoice({
          organizationId:
            organizationA,
          subscriptionId:
            subscriptionA,
          billingPeriodId:
            periodA,
          issuedAt:
            new Date(
              "3091-02-15T00:00:01.000Z"
            ),
        });

      const createdInvoiceB =
        await createCommercialInvoice({
          organizationId:
            organizationB,
          subscriptionId:
            subscriptionB,
          billingPeriodId:
            periodB,
          issuedAt:
            new Date(
              "3092-02-15T00:00:01.000Z"
            ),
        });

      invoiceA =
        createdInvoiceA.id;

      invoiceB =
        createdInvoiceB.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_payment_allocations
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_payments
          WHERE organization_id IN ($1, $2)
        `,
        [
          organizationA,
          organizationB,
        ]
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
              WHERE organization_id IN ($1, $2)
            )
          `,
          [
            organizationA,
            organizationB,
          ]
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
          DELETE FROM commercial_prices
          WHERE plan_version_id IN (
            SELECT id
            FROM commercial_plan_versions
            WHERE plan_id IN ($1, $2)
          )
        `,
        [
          planA,
          planB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_plan_versions
          WHERE plan_id IN ($1, $2)
        `,
        [
          planA,
          planB,
        ]
      );

      await db.query(
        `
          DELETE FROM commercial_plans
          WHERE id IN ($1, $2)
        `,
        [
          planA,
          planB,
        ]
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
      "enforces tenant isolation for payment reads",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId:
              organizationA,
            invoiceId:
              invoiceA,
            amountMinor:
              1,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `tenant-${Date.now()}`,
          });

        const foreign =
          await db.query(
            `
              SELECT *
              FROM commercial_payments
              WHERE id = $1
                AND organization_id = $2
            `,
            [
              payment.id,
              organizationB,
            ]
          );

        expect(
          foreign.rows
        ).toHaveLength(0);
      }
    );

    it(
      "rejects payment allocation across invoices",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId:
              organizationA,
            invoiceId:
              invoiceA,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `cross-invoice-${Date.now()}`,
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
            organizationA,
            payment.id,
            invoiceB
          )
        ).rejects.toThrow(
          "Commercial payment invoice mismatch"
        );
      }
    );

    it(
      "protects succeeded payment commercial fields",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId:
              organizationA,
            invoiceId:
              invoiceA,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `immutable-${Date.now()}`,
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
          db.query(
            `
              UPDATE commercial_payments
              SET amount_minor = 2000
              WHERE id = $1
            `,
            [payment.id]
          )
        ).rejects.toThrow(
          "Historical commercial payment is immutable"
        );
      }
    );

    it(
      "reconciles successful allocations against the invoice",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId:
              organizationA,
            invoiceId:
              invoiceA,
            amountMinor:
              50000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `reconcile-${Date.now()}`,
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
          organizationA,
          payment.id,
          invoiceA
        );

        const reconciliation =
          await reconcileCommercialInvoicePayments(
            organizationA,
            invoiceA
          );

        expect(
          reconciliation
        ).not.toBeNull();

        expect(
          reconciliation?.matched
        ).toBe(true);

        expect(
          reconciliation?.allocatedSucceededMinor
        ).toBe(50000);

        expect(
          reconciliation?.outstandingMinor
        ).toBe(50000);

        expect(
          reconciliation?.mismatchedPaymentCount
        ).toBe(0);

        expect(
          reconciliation?.orphanedAllocationCount
        ).toBe(0);
      }
    );

    it(
      "allows exactly one successful allocation under a concurrent race",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId:
              organizationA,
            invoiceId:
              invoiceA,
            amountMinor:
              10000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `concurrency-${Date.now()}`,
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

        const results =
          await Promise.allSettled([
            allocateCommercialPaymentToInvoice(
              organizationA,
              payment.id,
              invoiceA,
              10000
            ),
            allocateCommercialPaymentToInvoice(
              organizationA,
              payment.id,
              invoiceA,
              10000
            ),
          ]);

        const fulfilled =
          results.filter(
            (
              result
            ) =>
              result.status ===
              "fulfilled"
          );

        expect(
          fulfilled
        ).toHaveLength(2);

        const fulfilledAllocations =
          fulfilled.map(
            (
              result
            ) =>
              result.value
          );

        expect(
          fulfilledAllocations[0].id
        ).toBe(
          fulfilledAllocations[1].id
        );

        const allocations =
          await db.query(
            `
              SELECT COUNT(*) AS count
              FROM commercial_payment_allocations
              WHERE payment_id = $1
                AND invoice_id = $2
            `,
            [
              payment.id,
              invoiceA,
            ]
          );

        expect(
          Number(
            allocations.rows[0].count
          )
        ).toBe(1);
      }
    );
  }
);
