import { db } from "../../../db/postgres/client";

import type {
  CommercialInvoiceAdjustment,
} from "./adjustment-types";

function mapAdjustment(
  row: any
): CommercialInvoiceAdjustment {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    invoiceId:
      row.invoice_id,

    adjustmentType:
      row.adjustment_type,

    amountMinor:
      Number(
        row.amount_minor
      ),

    reason:
      row.reason,

    reference:
      row.reference ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

export async function createCommercialInvoiceAdjustment(
  input: {
    organizationId: string;
    invoiceId: string;
    adjustmentType:
      | "credit"
      | "debit";
    amountMinor: number;
    reason: string;
    reference?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialInvoiceAdjustment> {
  if (
    !Number.isSafeInteger(
      input.amountMinor
    ) ||
    input.amountMinor <= 0
  ) {
    throw new Error(
      "Commercial invoice adjustment amount must be a positive safe integer"
    );
  }

  if (
    !input.reason.trim()
  ) {
    throw new Error(
      "Commercial invoice adjustment reason is required"
    );
  }

  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const invoice =
      await client.query(
        `
          SELECT
            id,
            organization_id,
            status
          FROM commercial_invoices
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          input.invoiceId,
          input.organizationId,
        ]
      );

    if (
      invoice.rows.length === 0
    ) {
      throw new Error(
        "Commercial invoice not found"
      );
    }

    if (
      invoice.rows[0].status !==
      "issued"
    ) {
      throw new Error(
        "Commercial invoice adjustment requires an issued invoice"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_invoice_adjustments (
            organization_id,
            invoice_id,
            adjustment_type,
            amount_minor,
            reason,
            reference,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            $7
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.invoiceId,
          input.adjustmentType,
          input.amountMinor,
          input.reason.trim(),
          input.reference ??
            null,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    await client.query(
      "COMMIT"
    );

    return mapAdjustment(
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

export async function listCommercialInvoiceAdjustments(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoiceAdjustment[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_invoice_adjustments
        WHERE organization_id = $1
          AND invoice_id = $2
        ORDER BY created_at ASC
      `,
      [
        organizationId,
        invoiceId,
      ]
    );

  return result.rows.map(
    mapAdjustment
  );
}
