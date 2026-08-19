import { db } from "../../../db/postgres/client";

import type {
  CommercialPaymentReconciliation,
} from "./reconciliation-types";

export async function reconcileCommercialInvoicePayments(
  organizationId: string,
  invoiceId: string
): Promise<CommercialPaymentReconciliation | null> {
  const invoice =
    await db.query(
      `
        SELECT
          id,
          organization_id,
          total_minor,
          currency
        FROM commercial_invoices
        WHERE id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [
        invoiceId,
        organizationId,
      ]
    );

  if (
    invoice.rows.length === 0
  ) {
    return null;
  }

  const invoiceRow =
    invoice.rows[0];

  const paymentSummary =
    await db.query(
      `
        SELECT
          COALESCE(
            SUM(
              CASE
                WHEN p.status = 'succeeded'
                THEN a.amount_minor
                ELSE 0
              END
            ),
            0
          ) AS allocated_succeeded_minor,

          COUNT(
            DISTINCT CASE
              WHEN p.currency <> i.currency
              THEN p.id
            END
          ) AS mismatched_payment_count,

          COUNT(
            DISTINCT CASE
              WHEN a.organization_id <> i.organization_id
              THEN a.id
            END
          ) AS orphaned_allocation_count

        FROM commercial_invoices i

        LEFT JOIN commercial_payment_allocations a
          ON a.invoice_id = i.id

        LEFT JOIN commercial_payments p
          ON p.id = a.payment_id

        WHERE i.id = $1
          AND i.organization_id = $2
      `,
      [
        invoiceId,
        organizationId,
      ]
    );

  const allocatedSucceededMinor =
    Number(
      paymentSummary.rows[0]
        .allocated_succeeded_minor
    );

  const invoiceTotalMinor =
    Number(
      invoiceRow.total_minor
    );

  const outstandingMinor =
    invoiceTotalMinor -
    allocatedSucceededMinor;

  const mismatchedPaymentCount =
    Number(
      paymentSummary.rows[0]
        .mismatched_payment_count
    );

  const orphanedAllocationCount =
    Number(
      paymentSummary.rows[0]
        .orphaned_allocation_count
    );

  const matched =
    allocatedSucceededMinor >= 0 &&
    allocatedSucceededMinor <=
      invoiceTotalMinor &&
    outstandingMinor >= 0 &&
    mismatchedPaymentCount === 0 &&
    orphanedAllocationCount === 0;

  return {
    invoiceId:
      invoiceId,

    organizationId:
      organizationId,

    invoiceTotalMinor,

    allocatedSucceededMinor,

    outstandingMinor,

    invoiceCurrency:
      invoiceRow.currency,

    mismatchedPaymentCount,

    orphanedAllocationCount,

    matched,
  };
}
