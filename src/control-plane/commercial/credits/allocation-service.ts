import { db } from "../../../db/postgres/client";

import type {
  CommercialCreditAllocation,
} from "./allocation-types";

function mapAllocation(
  row: any
): CommercialCreditAllocation {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    creditId:
      row.credit_id,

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

export async function allocateCommercialCreditToInvoice(
  organizationId: string,
  creditId: string,
  invoiceId: string,
  amountMinor: number
): Promise<CommercialCreditAllocation> {
  if (
    !Number.isSafeInteger(
      amountMinor
    ) ||
    amountMinor <= 0
  ) {
    throw new Error(
      "Commercial credit allocation amount must be a positive safe integer"
    );
  }

  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_credit_allocations
          WHERE credit_id = $1
            AND invoice_id = $2
          LIMIT 1
          FOR UPDATE
        `,
        [
          creditId,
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

    const credit =
      await client.query(
        `
          SELECT
            *
          FROM commercial_credits
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          creditId,
          organizationId,
        ]
      );

    if (
      credit.rows.length === 0
    ) {
      throw new Error(
        "Commercial credit not found"
      );
    }

    const creditRow =
      credit.rows[0];

    if (
      creditRow.status ===
      "void"
    ) {
      throw new Error(
        "Commercial credit is void"
      );
    }

    const invoice =
      await client.query(
        `
          SELECT
            id,
            organization_id,
            total_minor,
            currency,
            status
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

    const invoiceRow =
      invoice.rows[0];

    if (
      invoiceRow.status !==
      "issued"
    ) {
      throw new Error(
        "Commercial credit requires an issued invoice"
      );
    }

    if (
      creditRow.currency !==
      invoiceRow.currency
    ) {
      throw new Error(
        "Commercial credit allocation currency mismatch"
      );
    }

    const allocatedCredit =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(amount_minor),
              0
            ) AS allocated_minor
          FROM commercial_credit_allocations
          WHERE credit_id = $1
        `,
        [
          creditId,
        ]
      );

    const creditAllocatedMinor =
      Number(
        allocatedCredit.rows[0]
          .allocated_minor
      );

    const creditAvailableMinor =
      Number(
        creditRow.amount_minor
      ) -
      creditAllocatedMinor;

    if (
      amountMinor >
      creditAvailableMinor
    ) {
      throw new Error(
        "Commercial credit allocation exceeds available credit"
      );
    }

    const paymentBalance =
      await client.query(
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
            ) AS paid_minor
          FROM commercial_payment_allocations a
          INNER JOIN commercial_payments p
            ON p.id = a.payment_id
          WHERE a.invoice_id = $1
        `,
        [
          invoiceId,
        ]
      );

    const creditBalance =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(amount_minor),
              0
            ) AS credit_minor
          FROM commercial_credit_allocations
          WHERE invoice_id = $1
        `,
        [
          invoiceId,
        ]
      );

    const adjustments =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(
                CASE
                  WHEN adjustment_type = 'debit'
                  THEN amount_minor
                  ELSE 0
                END
              ),
              0
            ) AS debit_minor,

            COALESCE(
              SUM(
                CASE
                  WHEN adjustment_type = 'credit'
                  THEN amount_minor
                  ELSE 0
                END
              ),
              0
            ) AS credit_minor

          FROM commercial_invoice_adjustments
          WHERE invoice_id = $1
            AND organization_id = $2
        `,
        [
          invoiceId,
          organizationId,
        ]
      );

    const paidMinor =
      Number(
        paymentBalance.rows[0]
          .paid_minor
      );

    const invoiceCreditMinor =
      Number(
        creditBalance.rows[0]
          .credit_minor
      );

    const debitAdjustmentMinor =
      Number(
        adjustments.rows[0]
          .debit_minor
      );

    const creditAdjustmentMinor =
      Number(
        adjustments.rows[0]
          .credit_minor
      );

    const outstandingMinor =
      Number(
        invoiceRow.total_minor
      ) -
      paidMinor -
      invoiceCreditMinor +
      debitAdjustmentMinor -
      creditAdjustmentMinor;

    if (
      amountMinor >
      Math.max(
        outstandingMinor,
        0
      )
    ) {
      throw new Error(
        "Commercial credit allocation exceeds invoice outstanding balance"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_credit_allocations (
            organization_id,
            credit_id,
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
          creditId,
          invoiceId,
          amountMinor,
        ]
      );

    const newCreditAllocatedMinor =
      creditAllocatedMinor +
      amountMinor;

    const newCreditStatus =
      newCreditAllocatedMinor ===
      Number(
        creditRow.amount_minor
      )
        ? "exhausted"
        : "available";

    await client.query(
      `
        UPDATE commercial_credits
        SET
          status = $1,
          updated_at = NOW()
        WHERE id = $2
          AND organization_id = $3
      `,
      [
        newCreditStatus,
        creditId,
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
