import { db } from "../../../db/postgres/client";

import type {
  CommercialInvoiceReconciliation,
} from "./reconciliation-types";

export async function reconcileCommercialInvoice(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoiceReconciliation | null> {
  const result =
    await db.query(
      `
        SELECT
          i.id AS invoice_id,
          i.organization_id,
          i.subscription_id,
          i.billing_period_id,
          i.currency AS invoice_currency,
          i.subtotal_minor,
          i.total_minor,

          bp.amount_minor AS billing_period_amount_minor,
          bp.currency AS billing_period_currency,

          COALESCE(
            SUM(li.line_total_minor),
            0
          ) AS line_items_total_minor

        FROM commercial_invoices i

        INNER JOIN commercial_billing_periods bp
          ON bp.id = i.billing_period_id
         AND bp.organization_id = i.organization_id
         AND bp.subscription_id = i.subscription_id

        LEFT JOIN commercial_invoice_line_items li
          ON li.invoice_id = i.id

        WHERE i.id = $1
          AND i.organization_id = $2

        GROUP BY
          i.id,
          i.organization_id,
          i.subscription_id,
          i.billing_period_id,
          i.currency,
          i.subtotal_minor,
          i.total_minor,
          bp.amount_minor,
          bp.currency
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

  const billingPeriodAmountMinor =
    Number(
      row.billing_period_amount_minor
    );

  const invoiceSubtotalMinor =
    Number(
      row.subtotal_minor
    );

  const invoiceTotalMinor =
    Number(
      row.total_minor
    );

  const lineItemsTotalMinor =
    Number(
      row.line_items_total_minor
    );

  const identityMatched =
    row.organization_id ===
      organizationId &&
    row.subscription_id !== null &&
    row.billing_period_id !== null;

  const currencyMatched =
    row.invoice_currency ===
    row.billing_period_currency;

  const totalsMatched =
    invoiceSubtotalMinor ===
      billingPeriodAmountMinor &&
    invoiceTotalMinor ===
      billingPeriodAmountMinor &&
    lineItemsTotalMinor ===
      invoiceSubtotalMinor;

  return {
    invoiceId:
      row.invoice_id,

    organizationId:
      row.organization_id,

    billingPeriodId:
      row.billing_period_id,

    subscriptionId:
      row.subscription_id,

    matched:
      identityMatched &&
      currencyMatched &&
      totalsMatched,

    billingPeriodAmountMinor,

    invoiceSubtotalMinor,

    invoiceTotalMinor,

    lineItemsTotalMinor,

    billingPeriodCurrency:
      row.billing_period_currency,

    invoiceCurrency:
      row.invoice_currency,

    identityMatched,

    currencyMatched,

    totalsMatched,
  };
}
