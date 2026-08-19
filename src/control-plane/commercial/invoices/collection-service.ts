import { db } from "../../../db/postgres/client";

import type {
  CommercialInvoiceCollectionState,
  CommercialInvoiceCollectionStatus,
} from "./collection-types";

function mapCollectionState(
  row: any
): CommercialInvoiceCollectionState {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    invoiceId:
      row.invoice_id,

    status:
      row.status,

    graceUntil:
      row.grace_until ??
      null,

    retryCount:
      Number(
        row.retry_count
      ),

    lastRetryAt:
      row.last_retry_at ??
      null,

    resolvedAt:
      row.resolved_at ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

export async function getCommercialInvoiceCollectionState(
  organizationId: string,
  invoiceId: string
): Promise<CommercialInvoiceCollectionState | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_invoice_collection_states
        WHERE organization_id = $1
          AND invoice_id = $2
        LIMIT 1
      `,
      [
        organizationId,
        invoiceId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCollectionState(
    result.rows[0]
  );
}

export async function evaluateCommercialInvoiceCollectionState(
  organizationId: string,
  invoiceId: string,
  now: Date = new Date()
): Promise<CommercialInvoiceCollectionState | null> {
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
            i.id,
            i.organization_id,
            i.status,
            i.due_at,
            i.total_minor
          FROM commercial_invoices i
          WHERE i.id = $1
            AND i.organization_id = $2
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
      await client.query(
        "ROLLBACK"
      );

      return null;
    }

    const invoiceRow =
      invoice.rows[0];

    const balance =
      await client.query(
        `
          SELECT
            COALESCE(
              (
                SELECT
                  SUM(
                    CASE
                      WHEN p.status IN (
                        'succeeded',
                        'refunded'
                      )
                      THEN
                        GREATEST(
                          a.amount_minor -
                          COALESCE(
                            (
                              SELECT
                                SUM(
                                  r.amount_minor
                                )
                              FROM commercial_payment_refunds r
                              WHERE r.payment_id = p.id
                                AND r.status = 'succeeded'
                            ),
                            0
                          ),
                          0
                        )
                      ELSE 0
                    END
                  )
                FROM commercial_payment_allocations a
                INNER JOIN commercial_payments p
                  ON p.id = a.payment_id
                WHERE a.invoice_id = $1
              ),
              0
            ) AS paid_minor,

            COALESCE(
              (
                SELECT
                  SUM(
                    ca.amount_minor
                  )
                FROM commercial_credit_allocations ca
                WHERE ca.invoice_id = $1
              ),
              0
            ) AS credit_minor,

            COALESCE(
              (
                SELECT
                  SUM(
                    CASE
                      WHEN ia.adjustment_type = 'credit'
                      THEN ia.amount_minor
                      ELSE 0
                    END
                  )
                FROM commercial_invoice_adjustments ia
                WHERE ia.invoice_id = $1
                  AND ia.organization_id = $2
              ),
              0
            ) AS credit_adjustment_minor,

            COALESCE(
              (
                SELECT
                  SUM(
                    CASE
                      WHEN ia.adjustment_type = 'debit'
                      THEN ia.amount_minor
                      ELSE 0
                    END
                  )
                FROM commercial_invoice_adjustments ia
                WHERE ia.invoice_id = $1
                  AND ia.organization_id = $2
              ),
              0
            ) AS debit_adjustment_minor
        `,
        [
          invoiceId,
          organizationId,
        ]
      );

    const row =
      balance.rows[0];

    const outstandingMinor =
      Math.max(
        Number(
          invoiceRow.total_minor
        ) -
          Number(
            row.paid_minor
          ) -
          Number(
            row.credit_minor
          ) -
          Number(
            row.credit_adjustment_minor
          ) +
          Number(
            row.debit_adjustment_minor
          ),
        0
      );

    const dueAt =
      invoiceRow.due_at
        ? new Date(
            invoiceRow.due_at
          )
        : null;

    let targetStatus:
      CommercialInvoiceCollectionStatus;

    if (
      invoiceRow.status ===
        "void" ||
      outstandingMinor === 0
    ) {
      targetStatus =
        "resolved";
    } else if (
      !dueAt ||
      now < dueAt
    ) {
      targetStatus =
        "not_due";
    } else {
      targetStatus =
        "past_due";
    }

    const existing =
      await client.query(
        `
          SELECT *
          FROM commercial_invoice_collection_states
          WHERE invoice_id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          invoiceId,
          organizationId,
        ]
      );

    let result;

    if (
      existing.rows.length === 0
    ) {
      result =
        await client.query(
          `
            INSERT INTO commercial_invoice_collection_states (
              organization_id,
              invoice_id,
              status
            )
            VALUES (
              $1,
              $2,
              $3
            )
            RETURNING *
          `,
          [
            organizationId,
            invoiceId,
            targetStatus,
          ]
        );
    } else {
      const current =
        existing.rows[0].status as
          CommercialInvoiceCollectionStatus;

      if (
        current ===
        "resolved"
      ) {
        targetStatus =
          "resolved";
      } else if (
        current ===
        "collection"
        &&
        targetStatus ===
        "past_due"
      ) {
        targetStatus =
          "collection";
      }

      result =
        await client.query(
          `
            UPDATE commercial_invoice_collection_states
            SET
              status = $1,
              resolved_at =
                CASE
                  WHEN $1 = 'resolved'
                    THEN COALESCE(
                      resolved_at,
                      NOW()
                    )
                  ELSE NULL
                END,
              updated_at = NOW()
            WHERE id = $2
              AND organization_id = $3
            RETURNING *
          `,
          [
            targetStatus,
            existing.rows[0].id,
            organizationId,
          ]
        );
    }

    await client.query(
      "COMMIT"
    );

    return mapCollectionState(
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

export async function scheduleCommercialInvoiceCollectionRetry(
  organizationId: string,
  invoiceId: string,
  graceUntil: Date
): Promise<CommercialInvoiceCollectionState> {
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
          FROM commercial_invoice_collection_states
          WHERE organization_id = $1
            AND invoice_id = $2
          FOR UPDATE
        `,
        [
          organizationId,
          invoiceId,
        ]
      );

    if (
      existing.rows.length === 0
    ) {
      throw new Error(
        "Commercial invoice collection state not found"
      );
    }

    if (
      ![
        "past_due",
        "collection",
      ].includes(
        existing.rows[0].status
      )
    ) {
      throw new Error(
        "Commercial invoice is not eligible for collection retry"
      );
    }

    const result =
      await client.query(
        `
          UPDATE commercial_invoice_collection_states
          SET
            status = 'collection',
            grace_until = $1,
            retry_count = retry_count + 1,
            last_retry_at = NOW(),
            updated_at = NOW()
          WHERE id = $2
            AND organization_id = $3
          RETURNING *
        `,
        [
          graceUntil,
          existing.rows[0].id,
          organizationId,
        ]
      );

    await client.query(
      "COMMIT"
    );

    return mapCollectionState(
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
