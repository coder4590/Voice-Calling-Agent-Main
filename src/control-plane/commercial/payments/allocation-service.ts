import { db } from "../../../db/postgres/client";

import type {
  CommercialPaymentAllocation,
} from "./allocation-types";

import {
  getCommercialInvoicePaymentBalance,
} from "./balance-service";

type CommercialDbClient = {
  query: (
    text: string,
    values?: unknown[]
  ) => Promise<{
    rows: any[];
  }>;
};

function mapAllocation(
  row: any
): CommercialPaymentAllocation {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    paymentId:
      row.payment_id,

    invoiceId:
      row.invoice_id,

    amountMinor:
      Number(
        row.amount_minor
      ),

    createdAt:
      row.created_at,
  };
}

export async function allocateCommercialPaymentToInvoice(
  organizationId: string,
  paymentId: string,
  invoiceId: string,
  amountMinor?: number
): Promise<CommercialPaymentAllocation> {
  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const payment =
      await client.query(
        `
          SELECT
            p.*
          FROM commercial_payments p
          INNER JOIN commercial_invoices i
            ON i.id = p.invoice_id
          WHERE p.id = $1
            AND p.organization_id = $2
            AND i.organization_id = $2
          FOR UPDATE
        `,
        [
          paymentId,
          organizationId,
        ]
      );

    if (
      payment.rows.length === 0
    ) {
      throw new Error(
        "Commercial payment not found"
      );
    }

    const paymentRow =
      payment.rows[0];

    if (
      paymentRow.invoice_id !==
      invoiceId
    ) {
      throw new Error(
        "Commercial payment invoice mismatch"
      );
    }

    if (
      paymentRow.status !==
      "succeeded"
    ) {
      throw new Error(
        "Only succeeded commercial payments can be allocated"
      );
    }

    const invoice =
      await client.query(
        `
          SELECT
            id,
            organization_id,
            total_minor,
            currency
          FROM commercial_invoices
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          invoiceId,
          organizationId,
        ]
      );

    if (
      invoice.rows.length === 0
    ) {
      throw new Error(
        "Commercial invoice not found"
      );
    }

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_payment_allocations
          WHERE payment_id = $1
            AND invoice_id = $2
          LIMIT 1
        `,
        [
          paymentId,
          invoiceId,
        ]
      );

    if (
      existing.rows.length > 0
    ) {
      await client.query(
        "COMMIT"
      );

      return mapAllocation(
        existing.rows[0]
      );
    }

    const totalAllocation =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(
                a.amount_minor
              ),
              0
            ) AS allocated_minor
          FROM commercial_payment_allocations a
          INNER JOIN commercial_payments p
            ON p.id = a.payment_id
          WHERE a.invoice_id = $1
            AND p.status = 'succeeded'
        `,
        [
          invoiceId,
        ]
      );

    const allocatedMinor =
      Number(
        totalAllocation.rows[0]
          .allocated_minor
      );

    const invoiceTotalMinor =
      Number(
        invoice.rows[0].total_minor
      );

    const requestedMinor =
      amountMinor ??
      Number(
        paymentRow.amount_minor
      );

    if (
      !Number.isSafeInteger(
        requestedMinor
      ) ||
      requestedMinor <= 0
    ) {
      throw new Error(
        "Commercial payment allocation amount must be a positive safe integer"
      );
    }

    const outstandingMinor =
      invoiceTotalMinor -
      allocatedMinor;

    if (
      requestedMinor >
      outstandingMinor
    ) {
      throw new Error(
        "Commercial payment allocation exceeds invoice outstanding balance"
      );
    }

    if (
      paymentRow.currency !==
      invoice.rows[0].currency
    ) {
      throw new Error(
        "Commercial payment allocation currency mismatch"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_payment_allocations (
            organization_id,
            payment_id,
            invoice_id,
            amount_minor
          )
          VALUES (
            $1,
            $2,
            $3,
            $4
          )
          RETURNING *
        `,
        [
          organizationId,
          paymentId,
          invoiceId,
          requestedMinor,
        ]
      );

    const newAllocatedMinor =
      allocatedMinor +
      requestedMinor;

    const newPaymentStatus =
      newAllocatedMinor ===
      invoiceTotalMinor
        ? "paid"
        : "partially_paid";

    await client.query(
      `
        UPDATE commercial_invoices
        SET
          payment_status = $1,
          updated_at = NOW()
        WHERE id = $2
          AND organization_id = $3
      `,
      [
        newPaymentStatus,
        invoiceId,
        organizationId,
      ]
    );

    await client.query(
      "COMMIT"
    );

    return mapAllocation(
      result.rows[0]
    );
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    throw error;
  } finally {
    client.release();
  }
}
