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
  getCommercialPayment,
  listCommercialInvoicePayments,
} from "../../../src/control-plane/commercial/payments/service";

import {
  assertValidCommercialPaymentStatusTransition,
  canTransitionCommercialPaymentStatus,
} from "../../../src/control-plane/commercial/payments/lifecycle";

describe(
  "Commercial payment foundation",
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
            "Commercial Payment Foundation",
            `commercial-payment-foundation-${Date.now()}-${Math.random()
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
            `commercial-payment-foundation-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Payment Foundation Plan",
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
              "2899-02-15T00:00:01.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(
        "DELETE FROM commercial_payments WHERE organization_id = $1",
        [organizationId]
      );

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
      "creates and reads a pending payment for its issued invoice",
      async () => {
        const payment =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              499900,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId:
              `payment-${Date.now()}`,
          });

        expect(
          payment.amountMinor
        ).toBe(499900);

        expect(
          payment.currency
        ).toBe("PKR");

        expect(
          payment.status
        ).toBe("pending");

        const loaded =
          await getCommercialPayment(
            organizationId,
            payment.id
          );

        expect(
          loaded
        ).not.toBeNull();

        const payments =
          await listCommercialInvoicePayments(
            organizationId,
            invoiceId
          );

        expect(
          payments
        ).toHaveLength(1);
      }
    );

    it(
      "enforces the payment lifecycle contract",
      () => {
        expect(
          canTransitionCommercialPaymentStatus(
            "pending",
            "succeeded"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialPaymentStatus(
            "pending",
            "failed"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialPaymentStatus(
            "succeeded",
            "refunded"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialPaymentStatus(
            "succeeded",
            "pending"
          )
        ).toBe(false);

        expect(
          () =>
            assertValidCommercialPaymentStatusTransition(
              "succeeded",
              "pending"
            )
        ).toThrow(
          "Invalid commercial payment status transition: succeeded -> pending"
        );
      }
    );

    it(
      "rejects currency mismatch",
      async () => {
        await expect(
          createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              499900,
            currency:
              "USD",
            provider:
              "manual",
            providerPaymentId:
              `currency-mismatch-${Date.now()}`,
          })
        ).rejects.toThrow(
          "Commercial payment currency mismatch"
        );
      }
    );

    it(
      "enforces provider-payment uniqueness",
      async () => {
        const providerPaymentId =
          `duplicate-provider-payment-${Date.now()}`;

        const first =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId,
          });

        const duplicate =
          await createCommercialPayment({
            organizationId,
            invoiceId,
            amountMinor:
              1000,
            currency:
              "PKR",
            provider:
              "manual",
            providerPaymentId,
          });

        expect(
          duplicate.id
        ).toBe(
          first.id
        );
      }
    );
  }
);
