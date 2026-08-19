import { db } from "../../../db/postgres/client";

import type {
  CommercialPaymentRefund,
} from "./refund-types";

function mapRefund(
  row: any
): CommercialPaymentRefund {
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

    currency:
      row.currency,

    status:
      row.status,

    provider:
      row.provider,

    providerRefundId:
      row.provider_refund_id,

    reason:
      row.reason ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

export async function createCommercialPaymentRefund(
  input: {
    organizationId: string;
    paymentId: string;
    amountMinor: number;
    currency: string;
    provider: string;
    providerRefundId: string;
    reason?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialPaymentRefund> {
  if (
    !Number.isSafeInteger(
      input.amountMinor
    ) ||
    input.amountMinor <= 0
  ) {
    throw new Error(
      "Commercial payment refund amountMinor must be a positive safe integer"
    );
  }

  const currency =
    input.currency
      .trim()
      .toUpperCase();

  const provider =
    input.provider.trim();

  const providerRefundId =
    input.providerRefundId.trim();

  if (!provider) {
    throw new Error(
      "Commercial payment refund provider is required"
    );
  }

  if (!providerRefundId) {
    throw new Error(
      "Commercial payment refund providerRefundId is required"
    );
  }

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
          WHERE p.id = $1
            AND p.organization_id = $2
          FOR UPDATE
        `,
        [
          input.paymentId,
          input.organizationId,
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
      ![
        "succeeded",
        "refunded",
      ].includes(
        paymentRow.status
      )
    ) {
      throw new Error(
        "Only succeeded commercial payments can be refunded"
      );
    }

    if (
      paymentRow.currency !==
      currency
    ) {
      throw new Error(
        "Commercial payment refund currency mismatch"
      );
    }

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_payment_refunds
          WHERE provider = $1
            AND provider_refund_id = $2
          LIMIT 1
          FOR UPDATE
        `,
        [
          provider,
          providerRefundId,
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
        existingRow.payment_id !==
        input.paymentId ||
        Number(
          existingRow.amount_minor
        ) !==
        input.amountMinor ||
        existingRow.currency !==
        currency
      ) {
        throw new Error(
          "Commercial payment refund idempotency identity mismatch"
        );
      }

      await client.query(
        "COMMIT"
      );

      return mapRefund(
        existingRow
      );
    }

    const refundTotals =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(amount_minor),
              0
            ) AS refunded_minor
          FROM commercial_payment_refunds
          WHERE payment_id = $1
            AND status = 'succeeded'
        `,
        [
          input.paymentId,
        ]
      );

    const refundedMinor =
      Number(
        refundTotals.rows[0]
          .refunded_minor
      );

    const paymentAmountMinor =
      Number(
        paymentRow.amount_minor
      );

    if (
      refundedMinor +
        input.amountMinor >
      paymentAmountMinor
    ) {
      throw new Error(
        "Commercial payment refund exceeds refundable amount"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_payment_refunds (
            organization_id,
            payment_id,
            invoice_id,
            amount_minor,
            currency,
            status,
            provider,
            provider_refund_id,
            reason,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            'succeeded',
            $6,
            $7,
            $8,
            $9
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.paymentId,
          paymentRow.invoice_id,
          input.amountMinor,
          currency,
          provider,
          providerRefundId,
          input.reason ??
            null,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    const totalRefundedMinor =
      refundedMinor +
      input.amountMinor;

    if (
      totalRefundedMinor ===
      paymentAmountMinor
    ) {
      await client.query(
        `
          UPDATE commercial_payments
          SET
            status = 'refunded',
            updated_at = NOW()
          WHERE id = $1
            AND organization_id = $2
        `,
        [
          input.paymentId,
          input.organizationId,
        ]
      );
    }

    await client.query(
      "COMMIT"
    );

    return mapRefund(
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
        "commercial_payment_refunds_provider_identity_unique"
    ) {
      const existing =
        await db.query(
          `
            SELECT *
            FROM commercial_payment_refunds
            WHERE provider = $1
              AND provider_refund_id = $2
            LIMIT 1
          `,
          [
            provider,
            providerRefundId,
          ]
        );

      if (
        existing.rows.length > 0
      ) {
        return mapRefund(
          existing.rows[0]
        );
      }
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function listCommercialPaymentRefunds(
  organizationId: string,
  paymentId: string
): Promise<CommercialPaymentRefund[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_payment_refunds
        WHERE organization_id = $1
          AND payment_id = $2
        ORDER BY created_at ASC
      `,
      [
        organizationId,
        paymentId,
      ]
    );

  return result.rows.map(
    mapRefund
  );
}
