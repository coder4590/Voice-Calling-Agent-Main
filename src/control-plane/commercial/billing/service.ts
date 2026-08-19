import { db } from "../../../db/postgres/client";

import type {
  CommercialBillingPeriod,
} from "./types";

import type {
  CommercialSubscription,
} from "../subscriptions/types";

import {
  assertValidCommercialBillingPeriodStatusTransition,
} from "./lifecycle";

function mapBillingPeriod(
  row: any
): CommercialBillingPeriod {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    subscriptionId:
      row.subscription_id,

    planId:
      row.plan_id,

    planVersionId:
      row.plan_version_id,

    periodStart:
      row.period_start,

    periodEnd:
      row.period_end,

    billingInterval:
      row.billing_interval,

    currency:
      row.currency,

    amountMinor:
      Number(
        row.amount_minor
      ),

    catalogSnapshot:
      row.catalog_snapshot,

    status:
      row.status,

    finalizedAt:
      row.finalized_at ??
      null,

    createdAt:
      row.created_at,
  };
}

export async function insertCommercialBillingPeriod(
  client: {
    query: (
      text: string,
      values?: unknown[]
    ) => Promise<{
      rows: any[];
    }>;
  },
  subscription:
    CommercialSubscription
): Promise<CommercialBillingPeriod> {
  const result =
    await client.query(
      `
        INSERT INTO commercial_billing_periods (
          organization_id,
          subscription_id,
          plan_id,
          plan_version_id,
          period_start,
          period_end,
          billing_interval,
          currency,
          amount_minor,
          catalog_snapshot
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
          $10
        )
        RETURNING *
      `,
      [
        subscription.organizationId,
        subscription.id,
        subscription.planId,
        subscription.planVersionId,
        subscription.currentPeriodStart,
        subscription.currentPeriodEnd,
        subscription.billingInterval,
        subscription.currency,
        subscription.amountMinor,
        JSON.stringify(
          subscription.catalogSnapshot
        ),
      ]
    );

  return mapBillingPeriod(
    result.rows[0]
  );
}

export async function createCommercialBillingPeriod(
  subscription:
    CommercialSubscription
): Promise<CommercialBillingPeriod> {
  return insertCommercialBillingPeriod(
    db,
    subscription
  );
}

export async function getCurrentCommercialBillingPeriod(
  organizationId: string,
  subscriptionId: string
): Promise<CommercialBillingPeriod | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_billing_periods
        WHERE organization_id = $1
          AND subscription_id = $2
          AND status = 'open'
        ORDER BY
          period_start DESC
        LIMIT 1
      `,
      [
        organizationId,
        subscriptionId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapBillingPeriod(
    result.rows[0]
  );
}

export async function finalizeCommercialBillingPeriod(
  organizationId: string,
  subscriptionId: string,
  billingPeriodId: string,
  finalizedAt: Date
): Promise<CommercialBillingPeriod> {
  const existing =
    await db.query(
      `
        SELECT *
        FROM commercial_billing_periods
        WHERE id = $1
          AND organization_id = $2
          AND subscription_id = $3
        LIMIT 1
      `,
      [
        billingPeriodId,
        organizationId,
        subscriptionId,
      ]
    );

  if (
    existing.rows.length === 0
  ) {
    throw new Error(
      "Commercial billing period not found"
    );
  }

  const current =
    mapBillingPeriod(
      existing.rows[0]
    );

  assertValidCommercialBillingPeriodStatusTransition(
    current.status,
    "finalized"
  );

  const result =
    await db.query(
      `
        UPDATE commercial_billing_periods
        SET
          status = 'finalized',
          finalized_at = $4
        WHERE id = $1
          AND organization_id = $2
          AND subscription_id = $3
          AND status = 'open'
        RETURNING *
      `,
      [
        billingPeriodId,
        organizationId,
        subscriptionId,
        finalizedAt,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    throw new Error(
      "Commercial billing period changed concurrently"
    );
  }

  return mapBillingPeriod(
    result.rows[0]
  );
}
