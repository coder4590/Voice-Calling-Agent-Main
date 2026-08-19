import { db } from "../../../db/postgres/client";

export type CommercialInvoicePaymentBalance = {
  invoiceId: string;

  organizationId: string;

  invoiceTotalMinor: number;

  allocatedSucceededMinor: number;

  allocatedCreditMinor: number;

  debitAdjustmentMinor: number;

  creditAdjustmentMinor: number;

  outstandingMinor: number;

  paymentStatus:
    | "not_paid"
    | "partially_paid"
    | "paid";
};

export async function getCommercialInvoicePaymentBalance(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoicePaymentBalance | null> {
  const result =
    await db.query(
      `
        SELECT
          i.id AS invoice_id,
          i.organization_id,
          i.total_minor,

          COALESCE(
            (
              SELECT
                SUM(
                  CASE
                    WHEN p.status IN ('succeeded', 'refunded')
                    THEN
                      a.amount_minor -
                      COALESCE(
                        (
                          SELECT
                            SUM(r.amount_minor)
                          FROM commercial_payment_refunds r
                          WHERE r.payment_id = p.id
                            AND r.status = 'succeeded'
                        ),
                        0
                      )
                    ELSE 0
                  END
                )
              FROM commercial_payment_allocations a
              INNER JOIN commercial_payments p
                ON p.id = a.payment_id
              WHERE a.invoice_id = i.id
            ),
            0
          ) AS allocated_succeeded_minor,

          COALESCE(
            (
              SELECT
                SUM(
                  ca.amount_minor
                )
              FROM commercial_credit_allocations ca
              WHERE ca.invoice_id = i.id
            ),
            0
          ) AS allocated_credit_minor,

          COALESCE(
            (
              SELECT
                SUM(
                  CASE
                    WHEN adjustment_type = 'debit'
                    THEN amount_minor
                    ELSE 0
                  END
                )
              FROM commercial_invoice_adjustments ia
              WHERE ia.invoice_id = i.id
                AND ia.organization_id = i.organization_id
            ),
            0
          ) AS debit_adjustment_minor,

          COALESCE(
            (
              SELECT
                SUM(
                  CASE
                    WHEN adjustment_type = 'credit'
                    THEN amount_minor
                    ELSE 0
                  END
                )
              FROM commercial_invoice_adjustments ia
              WHERE ia.invoice_id = i.id
                AND ia.organization_id = i.organization_id
            ),
            0
          ) AS credit_adjustment_minor

        FROM commercial_invoices i

        WHERE i.id = $1
          AND i.organization_id = $2

        LIMIT 1
      `,
      [
        invoiceId,
        organizationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  const row =
    result.rows[0];

  const invoiceTotalMinor =
    Number(
      row.total_minor
    );

  const allocatedSucceededMinor =
    Number(
      row.allocated_succeeded_minor
    );

  const allocatedCreditMinor =
    Number(
      row.allocated_credit_minor
    );

  const debitAdjustmentMinor =
    Number(
      row.debit_adjustment_minor
    );

  const creditAdjustmentMinor =
    Number(
      row.credit_adjustment_minor
    );

  const outstandingMinor =
    Math.max(
      invoiceTotalMinor -
        allocatedSucceededMinor -
        allocatedCreditMinor +
        debitAdjustmentMinor -
        creditAdjustmentMinor,
      0
    );

  const settledMinor =
    allocatedSucceededMinor +
    allocatedCreditMinor +
    creditAdjustmentMinor -
    debitAdjustmentMinor;

  let paymentStatus:
    | "not_paid"
    | "partially_paid"
    | "paid";

  if (
    settledMinor <= 0
  ) {
    paymentStatus =
      "not_paid";
  } else if (
    outstandingMinor > 0
  ) {
    paymentStatus =
      "partially_paid";
  } else {
    paymentStatus =
      "paid";
  }

  return {
    invoiceId:
      row.invoice_id,

    organizationId:
      row.organization_id,

    invoiceTotalMinor,

    allocatedSucceededMinor,

    allocatedCreditMinor,

    debitAdjustmentMinor,

    creditAdjustmentMinor,

    outstandingMinor,

    paymentStatus,
  };
}
