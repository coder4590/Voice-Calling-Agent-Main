import { db } from "../../../db/postgres/client";

import type {
  CommercialCredit,
} from "./types";

function mapCredit(
  row: any
): CommercialCredit {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    amountMinor:
      Number(
        row.amount_minor
      ),

    currency:
      row.currency,

    status:
      row.status,

    source:
      row.source,

    reference:
      row.reference ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

export async function createCommercialCredit(
  input: {
    organizationId: string;
    amountMinor: number;
    currency: string;
    source: string;
    reference?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialCredit> {
  if (
    !Number.isSafeInteger(
      input.amountMinor
    ) ||
    input.amountMinor <= 0
  ) {
    throw new Error(
      "Commercial credit amountMinor must be a positive safe integer"
    );
  }

  if (
    !input.source.trim()
  ) {
    throw new Error(
      "Commercial credit source is required"
    );
  }

  const currency =
    input.currency
      .trim()
      .toUpperCase();

  const result =
    await db.query(
      `
        INSERT INTO commercial_credits (
          organization_id,
          amount_minor,
          currency,
          source,
          reference,
          metadata
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6
        )
        RETURNING *
      `,
      [
        input.organizationId,
        input.amountMinor,
        currency,
        input.source.trim(),
        input.reference ??
          null,
        JSON.stringify(
          input.metadata ?? {}
        ),
      ]
    );

  return mapCredit(
    result.rows[0]
  );
}

export async function getCommercialCredit(
  organizationId: string,
  creditId: string
): Promise<CommercialCredit | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_credits
        WHERE id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [
        creditId,
        organizationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapCredit(
    result.rows[0]
  );
}
