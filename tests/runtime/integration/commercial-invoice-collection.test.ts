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
  getCommercialInvoiceCollectionState,
  evaluateCommercialInvoiceCollectionState,
  scheduleCommercialInvoiceCollectionRetry,
} from "../../../src/control-plane/commercial/invoices/collection-service";

import {
  canTransitionCommercialInvoiceCollectionStatus,
  assertValidCommercialInvoiceCollectionStatusTransition,
} from "../../../src/control-plane/commercial/invoices/collection-lifecycle";

describe(
  "Commercial invoice collection",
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
            "Commercial Invoice Collection",
            `commercial-invoice-collection-${Date.now()}-${Math.random()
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
            `commercial-invoice-collection-plan-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
          name:
            "Commercial Invoice Collection Plan",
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
          "Collection billing period was not created"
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
              "3399-02-15T00:00:01.000Z"
            ),
          dueAt:
            new Date(
              "3400-01-01T00:00:00.000Z"
            ),
        });

      invoiceId =
        invoice.id;
    });

    afterAll(async () => {
      await db.query(
        `
          DELETE FROM commercial_invoice_collection_states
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
      "starts as not_due before the invoice due date",
      async () => {
        const state =
          await evaluateCommercialInvoiceCollectionState(
            organizationId,
            invoiceId,
            new Date(
              "3399-12-31T00:00:00.000Z"
            )
          );

        expect(
          state?.status
        ).toBe("not_due");
      }
    );

    it(
      "becomes past_due after the due date",
      async () => {
        const state =
          await evaluateCommercialInvoiceCollectionState(
            organizationId,
            invoiceId,
            new Date(
              "3400-01-02T00:00:00.000Z"
            )
          );

        expect(
          state?.status
        ).toBe("past_due");

        const loaded =
          await getCommercialInvoiceCollectionState(
            organizationId,
            invoiceId
          );

        expect(
          loaded?.status
        ).toBe("past_due");
      }
    );

    it(
      "moves past_due into collection when a retry is scheduled",
      async () => {
        const retry =
          await scheduleCommercialInvoiceCollectionRetry(
            organizationId,
            invoiceId,
            new Date(
              "3400-01-05T00:00:00.000Z"
            )
          );

        expect(
          retry.retryCount
        ).toBe(1);

        expect(
          retry.status
        ).toBe("collection");

        expect(
          retry.graceUntil?.toISOString()
        ).toBe(
          "3400-01-05T00:00:00.000Z"
        );
      }
    );

    it(
      "resolves collection when the outstanding balance reaches zero",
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
              `collection-resolution-${Date.now()}`,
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

        const resolved =
          await evaluateCommercialInvoiceCollectionState(
            organizationId,
            invoiceId,
            new Date(
              "3400-01-06T00:00:00.000Z"
            )
          );

        expect(
          resolved?.status
        ).toBe("resolved");

        expect(
          resolved?.resolvedAt
        ).not.toBeNull();
      }
    );

    it(
      "enforces collection lifecycle transitions",
      () => {
        expect(
          canTransitionCommercialInvoiceCollectionStatus(
            "past_due",
            "collection"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialInvoiceCollectionStatus(
            "collection",
            "resolved"
          )
        ).toBe(true);

        expect(
          canTransitionCommercialInvoiceCollectionStatus(
            "resolved",
            "collection"
          )
        ).toBe(false);

        expect(
          () =>
            assertValidCommercialInvoiceCollectionStatusTransition(
              "resolved",
              "collection"
            )
        ).toThrow(
          "Invalid commercial invoice collection status transition: resolved -> collection"
        );
      }
    );
  }
);
