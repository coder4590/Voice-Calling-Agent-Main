import { db } from "../../../db/postgres/client";

import type {
  CommercialPayment,
} from "./types";

type CommercialDbClient = {
  query: (
    text: string,
    values?: unknown[]
  ) => Promise<{
    rows: any[];
  }>;
};

function mapPayment(
  row: any
): CommercialPayment {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    invoiceId:
      row.invoice_id,

    amountMinor:
      Number(
        row.amount_minor
      ),

    currency:
      row.currency,

    status:
      row.status,

    provider:
      row.provider,

    providerPaymentId:
      row.provider_payment_id,

    reference:
      row.reference ??
      null,

    attemptedAt:
      row.attempted_at ??
      null,

    completedAt:
      row.completed_at ??
      null,

    failedAt:
      row.failed_at ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

export async function createCommercialPayment(
  input: {
    organizationId: string;
    invoiceId: string;
    amountMinor: number;
    currency: string;
    provider: string;
    providerPaymentId: string;
    reference?: string | null;
    attemptedAt?: Date | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialPayment> {
  if (
    !Number.isSafeInteger(
      input.amountMinor
    ) ||
    input.amountMinor <= 0
  ) {
    throw new Error(
      "Commercial payment amountMinor must be a positive safe integer"
    );
  }

  if (
    !input.provider.trim()
  ) {
    throw new Error(
      "Commercial payment provider is required"
    );
  }

  if (
    !input.providerPaymentId.trim()
  ) {
    throw new Error(
      "Commercial payment providerPaymentId is required"
    );
  }

  const normalizedCurrency =
    input.currency
      .trim()
      .toUpperCase();

  const normalizedProvider =
    input.provider.trim();

  const normalizedProviderPaymentId =
    input.providerPaymentId.trim();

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
          FROM commercial_payments
          WHERE provider = $1
            AND provider_payment_id = $2
          LIMIT 1
          FOR UPDATE
        `,
        [
          normalizedProvider,
          normalizedProviderPaymentId,
        ]
      );

    if (
      existing.rows.length > 0
    ) {
      const existingRow =
        existing.rows[0];

      if (
        existingRow.organization_id !==
        input.organizationId ||
        existingRow.invoice_id !==
        input.invoiceId ||
        Number(
          existingRow.amount_minor
        ) !==
        input.amountMinor ||
        existingRow.currency !==
        normalizedCurrency
      ) {
        throw new Error(
          "Commercial payment idempotency identity mismatch"
        );
      }

      await client.query(
        "COMMIT"
      );

      return mapPayment(
        existingRow
      );
    }

    const invoice =
      await client.query(
        `
          SELECT
            id,
            organization_id,
            currency,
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

    const invoiceRow =
      invoice.rows[0];

    if (
      invoiceRow.status !==
      "issued"
    ) {
      throw new Error(
        "Commercial payment requires an issued invoice"
      );
    }

    if (
      invoiceRow.currency !==
      normalizedCurrency
    ) {
      throw new Error(
        "Commercial payment currency mismatch"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_payments (
            organization_id,
            invoice_id,
            amount_minor,
            currency,
            provider,
            provider_payment_id,
            reference,
            attempted_at,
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
            $8,
            $9
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.invoiceId,
          input.amountMinor,
          normalizedCurrency,
          normalizedProvider,
          normalizedProviderPaymentId,
          input.reference ??
            null,
          input.attemptedAt ??
            null,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    await client.query(
      "COMMIT"
    );

    return mapPayment(
      result.rows[0]
    );
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505" &&
      "constraint" in error &&
      error.constraint ===
        "commercial_payments_provider_identity_unique"
    ) {
      const existing =
        await db.query(
          `
            SELECT *
            FROM commercial_payments
            WHERE provider = $1
              AND provider_payment_id = $2
            LIMIT 1
          `,
          [
            normalizedProvider,
            normalizedProviderPaymentId,
          ]
        );

      if (
        existing.rows.length === 0
      ) {
        throw new Error(
          "Commercial payment already exists for provider payment"
        );
      }

      const existingRow =
        existing.rows[0];

      if (
        existingRow.organization_id !==
        input.organizationId ||
        existingRow.invoice_id !==
        input.invoiceId ||
        Number(
          existingRow.amount_minor
        ) !==
        input.amountMinor ||
        existingRow.currency !==
        normalizedCurrency
      ) {
        throw new Error(
          "Commercial payment idempotency identity mismatch"
        );
      }

      return mapPayment(
        existingRow
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function getCommercialPayment(
  organizationId: string,
  paymentId: string
): Promise<CommercialPayment | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_payments
        WHERE id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [
        paymentId,
        organizationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapPayment(
    result.rows[0]
  );
}

export async function listCommercialInvoicePayments(
  organizationId: string,
  invoiceId: string
): Promise<CommercialPayment[]> {
  const result =
    await db.query(
      `
        SELECT
          p.*
        FROM commercial_payments p
        INNER JOIN commercial_invoices i
          ON i.id = p.invoice_id
        WHERE p.invoice_id = $1
          AND p.organization_id = $2
          AND i.organization_id = $2
        ORDER BY
          p.created_at ASC
      `,
      [
        invoiceId,
        organizationId,
      ]
    );

  return result.rows.map(
    mapPayment
  );
}
