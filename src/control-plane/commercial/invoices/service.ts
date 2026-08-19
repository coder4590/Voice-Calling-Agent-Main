import { db } from "../../../db/postgres/client";

import type {
  CommercialInvoice,
} from "./types";

import {
  createCommercialInvoiceLineItem,
} from "./line-item-service";

type CommercialDbClient = {
  query: (
    text: string,
    values?: unknown[]
  ) => Promise<{
    rows: any[];
  }>;
};

function mapInvoice(
  row: any
): CommercialInvoice {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    subscriptionId:
      row.subscription_id,

    billingPeriodId:
      row.billing_period_id,

    invoiceNumber:
      row.invoice_number,

    issuedAt:
      row.issued_at ??
      null,

    dueAt:
      row.due_at ??
      null,

    currency:
      row.currency,

    subtotalMinor:
      Number(
        row.subtotal_minor
      ),

    totalMinor:
      Number(
        row.total_minor
      ),

    status:
      row.status,

    paymentStatus:
      row.payment_status,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

async function allocateCommercialInvoiceNumberWithClient(
  client: CommercialDbClient,
  issuedAt: Date
): Promise<string> {
  const year =
    issuedAt.getUTCFullYear();

  const result =
    await client.query(
      `
        INSERT INTO commercial_invoice_number_counters (
          invoice_year,
          last_number
        )
        VALUES (
          $1,
          1
        )
        ON CONFLICT (
          invoice_year
        )
        DO UPDATE SET
          last_number =
            commercial_invoice_number_counters.last_number + 1,
          updated_at =
            NOW()
        RETURNING last_number
      `,
      [year]
    );

  const number =
    Number(
      result.rows[0].last_number
    );

  if (
    !Number.isSafeInteger(
      number
    )
  ) {
    throw new Error(
      "Commercial invoice number exceeded safe integer range"
    );
  }

  return `INV-${year}-${String(
    number
  ).padStart(6, "0")}`;
}

export async function allocateCommercialInvoiceNumber(
  issuedAt: Date = new Date()
): Promise<string> {
  return allocateCommercialInvoiceNumberWithClient(
    db,
    issuedAt
  );
}

async function validateCommercialInvoiceTotals(
  client: CommercialDbClient,
  invoiceId: string
): Promise<void> {
  const result =
    await client.query(
      `
        SELECT
          i.currency,
          i.subtotal_minor,
          i.total_minor,
          COALESCE(
            SUM(li.line_total_minor),
            0
          ) AS line_total_minor,
          COUNT(
            DISTINCT li.currency
          ) AS currency_count,
          MIN(li.currency) AS line_currency
        FROM commercial_invoices i
        LEFT JOIN commercial_invoice_line_items li
          ON li.invoice_id = i.id
        WHERE i.id = $1
        GROUP BY
          i.id,
          i.currency,
          i.subtotal_minor,
          i.total_minor
      `,
      [invoiceId]
    );

  if (
    result.rows.length === 0
  ) {
    throw new Error(
      "Commercial invoice not found during total validation"
    );
  }

  const row =
    result.rows[0];

  const subtotalMinor =
    Number(
      row.subtotal_minor
    );

  const totalMinor =
    Number(
      row.total_minor
    );

  const lineTotalMinor =
    Number(
      row.line_total_minor
    );

  if (
    row.currency_count === "0"
  ) {
    throw new Error(
      "Commercial invoice must contain at least one line item"
    );
  }

  if (
    Number(
      row.currency_count
    ) !== 1
  ) {
    throw new Error(
      "Commercial invoice lines must use one currency"
    );
  }

  if (
    row.line_currency !==
    row.currency
  ) {
    throw new Error(
      "Commercial invoice line currency mismatch"
    );
  }

  if (
    lineTotalMinor !==
    subtotalMinor
  ) {
    throw new Error(
      "Commercial invoice subtotal does not match invoice line totals"
    );
  }

  if (
    totalMinor !==
    subtotalMinor
  ) {
    throw new Error(
      "Commercial invoice total does not match subtotal"
    );
  }
}

export async function createCommercialInvoice(
  input: {
    organizationId: string;
    subscriptionId: string;
    billingPeriodId: string;
    issuedAt?: Date;
    dueAt?: Date | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialInvoice> {
  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const billingPeriod =
      await client.query(
        `
          SELECT *
          FROM commercial_billing_periods
          WHERE id = $1
            AND organization_id = $2
            AND subscription_id = $3
          FOR UPDATE
        `,
        [
          input.billingPeriodId,
          input.organizationId,
          input.subscriptionId,
        ]
      );

    if (
      billingPeriod.rows.length === 0
    ) {
      throw new Error(
        "Commercial billing period not found"
      );
    }

    const period =
      billingPeriod.rows[0];

    if (
      period.status !==
      "finalized"
    ) {
      throw new Error(
        "Commercial billing period must be finalized before invoice creation"
      );
    }

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_invoices
          WHERE billing_period_id = $1
          LIMIT 1
        `,
        [input.billingPeriodId]
      );

    if (
      existing.rows.length > 0
    ) {
      throw new Error(
        "Commercial invoice already exists for billing period"
      );
    }

    const issuedAt =
      input.issuedAt ??
      new Date();

    const invoiceNumber =
      await allocateCommercialInvoiceNumberWithClient(
        client,
        issuedAt
      );

    const result =
      await client.query(
        `
          INSERT INTO commercial_invoices (
            organization_id,
            subscription_id,
            billing_period_id,
            invoice_number,
            issued_at,
            due_at,
            currency,
            subtotal_minor,
            total_minor,
            status,
            payment_status,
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
            $9,
            'issued',
            'not_paid',
            $10
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.subscriptionId,
          input.billingPeriodId,
          invoiceNumber,
          issuedAt,
          input.dueAt ??
            null,
          period.currency,
          Number(
            period.amount_minor
          ),
          Number(
            period.amount_minor
          ),
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    await createCommercialInvoiceLineItem(
      client,
      {
        invoiceId:
          result.rows[0].id,

        lineNumber:
          1,

        description:
          `Voice AI subscription — ${period.billing_interval}`,

        quantity:
          1,

        unitPriceMinor:
          Number(
            period.amount_minor
          ),

        lineTotalMinor:
          Number(
            period.amount_minor
          ),

        currency:
          period.currency,
      }
    );

    await validateCommercialInvoiceTotals(
      client,
      result.rows[0].id
    );

    await client.query(
      "COMMIT"
    );

    return mapInvoice(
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
        "commercial_invoices_unique_period"
    ) {
      throw new Error(
        "Commercial invoice already exists for billing period"
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function getCommercialInvoice(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoice | null> {
  const result =
    await db.query(
      `
        SELECT *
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
    result.rows.length === 0
  ) {
    return null;
  }

  return mapInvoice(
    result.rows[0]
  );
}
