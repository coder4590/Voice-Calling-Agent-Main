import { db } from "../../../db/postgres/client";

import type {
  CommercialInvoiceLineItem,
} from "./line-item-types";

type CommercialDbClient = {
  query: (
    text: string,
    values?: unknown[]
  ) => Promise<{
    rows: any[];
  }>;
};

function mapInvoiceLineItem(
  row: any
): CommercialInvoiceLineItem {
  return {
    id:
      row.id,

    invoiceId:
      row.invoice_id,

    lineNumber:
      Number(
        row.line_number
      ),

    description:
      row.description,

    quantity:
      Number(
        row.quantity
      ),

    unitPriceMinor:
      Number(
        row.unit_price_minor
      ),

    lineTotalMinor:
      Number(
        row.line_total_minor
      ),

    currency:
      row.currency,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

export async function createCommercialInvoiceLineItem(
  client: CommercialDbClient,
  input: {
    invoiceId: string;
    lineNumber: number;
    description: string;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
    currency: string;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialInvoiceLineItem> {
  if (
    !Number.isInteger(
      input.lineNumber
    ) ||
    input.lineNumber < 1
  ) {
    throw new Error(
      "Invoice line number must be a positive integer"
    );
  }

  if (
    !input.description.trim()
  ) {
    throw new Error(
      "Invoice line description is required"
    );
  }

  if (
    !Number.isFinite(
      input.quantity
    ) ||
    input.quantity <= 0
  ) {
    throw new Error(
      "Invoice line quantity must be a positive finite number"
    );
  }

  if (
    !Number.isSafeInteger(
      input.unitPriceMinor
    ) ||
    input.unitPriceMinor < 0
  ) {
    throw new Error(
      "Invoice line unitPriceMinor must be a non-negative safe integer"
    );
  }

  if (
    !Number.isSafeInteger(
      input.lineTotalMinor
    ) ||
    input.lineTotalMinor < 0
  ) {
    throw new Error(
      "Invoice line lineTotalMinor must be a non-negative safe integer"
    );
  }

  const expectedTotal =
    Math.round(
      input.quantity *
        input.unitPriceMinor
    );

  if (
    expectedTotal !==
    input.lineTotalMinor
  ) {
    throw new Error(
      "Invoice line total does not match quantity and unit price"
    );
  }

  const result =
    await client.query(
      `
        INSERT INTO commercial_invoice_line_items (
          invoice_id,
          line_number,
          description,
          quantity,
          unit_price_minor,
          line_total_minor,
          currency,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          $8
        )
        RETURNING *
      `,
      [
        input.invoiceId,
        input.lineNumber,
        input.description.trim(),
        input.quantity,
        input.unitPriceMinor,
        input.lineTotalMinor,
        input.currency.trim().toUpperCase(),
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapInvoiceLineItem(
    result.rows[0]
  );
}

export async function listCommercialInvoiceLineItems(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoiceLineItem[]> {
  const result =
    await db.query(
      `
        SELECT
          li.*
        FROM commercial_invoice_line_items li
        INNER JOIN commercial_invoices i
          ON i.id = li.invoice_id
        WHERE li.invoice_id = $1
          AND i.organization_id = $2
        ORDER BY
          li.line_number ASC
      `,
      [
        invoiceId,
        organizationId,
      ]
    );

  return result.rows.map(
    mapInvoiceLineItem
  );
}
