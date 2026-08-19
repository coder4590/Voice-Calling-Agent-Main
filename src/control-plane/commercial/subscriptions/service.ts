import { db } from "../../../db/postgres/client";

import {
  findOrganizationById,
} from "../../organizations/service";

import {
  buildCommercialCatalogSnapshot,
  listCommercialPricesForPlanVersion,
  resolveCommercialPlanVersion,
} from "../catalog/service";

import {
  assertValidCommercialSubscriptionStatusTransition,
} from "./lifecycle";

import {
  insertCommercialBillingPeriod,
} from "../billing/service";

import type {
  CommercialSubscription,
  CommercialSubscriptionStatus,
} from "./types";

function mapSubscription(
  row: any
): CommercialSubscription {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    planId:
      row.plan_id,

    planVersionId:
      row.plan_version_id,

    status:
      row.status,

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

    startedAt:
      row.started_at,

    currentPeriodStart:
      row.current_period_start,

    currentPeriodEnd:
      row.current_period_end,

    canceledAt:
      row.canceled_at ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function addBillingInterval(
  start: Date,
  interval:
    "monthly" | "yearly"
): Date {
  const result =
    new Date(
      start.getTime()
    );

  if (
    interval === "yearly"
  ) {
    result.setUTCFullYear(
      result.getUTCFullYear() + 1
    );

    return result;
  }

  const originalDay =
    result.getUTCDate();

  const targetMonth =
    result.getUTCMonth() + 1;

  result.setUTCDate(1);

  result.setUTCMonth(
    targetMonth
  );

  const lastDay =
    new Date(
      Date.UTC(
        result.getUTCFullYear(),
        result.getUTCMonth() + 1,
        0
      )
    ).getUTCDate();

  result.setUTCDate(
    Math.min(
      originalDay,
      lastDay
    )
  );

  return result;
}

export async function createCommercialSubscription(
  input: {
    organizationId: string;
    planId: string;

    billingInterval:
      "monthly" | "yearly";

    status?:
      CommercialSubscriptionStatus;

    startedAt?: Date;

    currentPeriodStart?: Date;

    metadata?:
      Record<string, unknown>;
  }
): Promise<CommercialSubscription> {
  const organization =
    await findOrganizationById(
      input.organizationId
    );

  if (!organization) {
    throw new Error(
      "Organization not found"
    );
  }

  if (
    organization.status !==
    "active"
  ) {
    throw new Error(
      "Organization must be active to create a commercial subscription"
    );
  }

  const startedAt =
    input.startedAt ??
    new Date();

  const planVersion =
    await resolveCommercialPlanVersion(
      input.planId,
      startedAt
    );

  if (!planVersion) {
    throw new Error(
      "No active commercial plan version is available for the subscription start time"
    );
  }

  const prices =
    await listCommercialPricesForPlanVersion(
      planVersion.id
    );

  const matchingPrices =
    prices.filter(
      (price) =>
        price.billingInterval ===
        input.billingInterval
    );

  if (
    matchingPrices.length === 0
  ) {
    throw new Error(
      `No ${input.billingInterval} price exists for the active commercial plan version`
    );
  }

  if (
    matchingPrices.length > 1
  ) {
    throw new Error(
      `Multiple ${input.billingInterval} prices exist for the active commercial plan version`
    );
  }

  const price =
    matchingPrices[0];

  const snapshot =
    await buildCommercialCatalogSnapshot(
      planVersion.id
    );

  if (!snapshot) {
    throw new Error(
      "Commercial catalog snapshot could not be created"
    );
  }

  if (
    snapshot.plan.id !==
    input.planId
  ) {
    throw new Error(
      "Commercial catalog snapshot plan mismatch"
    );
  }

  const periodStart =
    input.currentPeriodStart ??
    startedAt;

  const periodEnd =
    addBillingInterval(
      periodStart,
      input.billingInterval
    );

  const status =
    input.status ??
    "active";

  if (
    status === "canceled"
  ) {
    throw new Error(
      "A new subscription cannot start in canceled status"
    );
  }

  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const result =
      await client.query(
        `
          INSERT INTO commercial_subscriptions (
            organization_id,
            plan_id,
            plan_version_id,
            status,
            billing_interval,
            currency,
            amount_minor,
            catalog_snapshot,
            snapshot_version,
            started_at,
            current_period_start,
            current_period_end,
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
            $10,
            $11,
            $12,
            $13
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.planId,
          planVersion.id,
          status,
          input.billingInterval,
          price.currency,
          price.amountMinor,
          JSON.stringify(
            snapshot
          ),
          snapshot.snapshotVersion,
          startedAt,
          periodStart,
          periodEnd,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    const subscription =
      mapSubscription(
        result.rows[0]
      );

    await insertCommercialBillingPeriod(
      client,
      subscription
    );

    await client.query(
      "COMMIT"
    );

    return subscription;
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
        "idx_commercial_subscriptions_one_current"
    ) {
      throw new Error(
        "Organization already has a current commercial subscription"
      );
    }

    throw error;
  } finally {
    client.release();
  }
}

export async function getCommercialSubscription(
  organizationId: string,
  subscriptionId: string
): Promise<CommercialSubscription | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_subscriptions
        WHERE id = $1
          AND organization_id = $2
        LIMIT 1
      `,
      [
        subscriptionId,
        organizationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapSubscription(
    result.rows[0]
  );
}

export async function getCurrentCommercialSubscription(
  organizationId: string
): Promise<CommercialSubscription | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_subscriptions
        WHERE organization_id = $1
          AND status IN (
            'trialing',
            'active',
            'past_due'
          )
        ORDER BY
          created_at DESC
        LIMIT 1
      `,
      [organizationId]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapSubscription(
    result.rows[0]
  );
}

export async function transitionCommercialSubscriptionStatus(
  organizationId: string,
  subscriptionId: string,
  nextStatus:
    CommercialSubscriptionStatus
): Promise<CommercialSubscription> {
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
          FROM commercial_subscriptions
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          subscriptionId,
          organizationId,
        ]
      );

    if (
      existing.rows.length === 0
    ) {
      throw new Error(
        "Commercial subscription not found"
      );
    }

    const current =
      mapSubscription(
        existing.rows[0]
      );

    assertValidCommercialSubscriptionStatusTransition(
      current.status,
      nextStatus
    );

    const canceledAt =
      nextStatus ===
      "canceled"
        ? new Date()
        : current.canceledAt;

    const result =
      await client.query(
        `
          UPDATE commercial_subscriptions
          SET
            status = $2,
            canceled_at = $3,
            updated_at = NOW()
          WHERE id = $1
            AND organization_id = $4
          RETURNING *
        `,
        [
          subscriptionId,
          nextStatus,
          canceledAt,
          organizationId,
        ]
      );

    await client.query(
      "COMMIT"
    );

    return mapSubscription(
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


export async function renewCommercialSubscription(
  organizationId: string,
  subscriptionId: string,
  asOf: Date = new Date()
): Promise<CommercialSubscription> {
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
          FROM commercial_subscriptions
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          subscriptionId,
          organizationId,
        ]
      );

    if (
      existing.rows.length === 0
    ) {
      throw new Error(
        "Commercial subscription not found"
      );
    }

    const current =
      mapSubscription(
        existing.rows[0]
      );

    if (
      current.status !==
      "active"
    ) {
      throw new Error(
        `Commercial subscription cannot renew from status: ${current.status}`
      );
    }

    if (
      asOf.getTime() <
      current.currentPeriodEnd.getTime()
    ) {
      throw new Error(
        "Commercial subscription cannot renew before the current period ends"
      );
    }

    const nextPeriodStart =
      current.currentPeriodEnd;

    const nextPeriodEnd =
      addBillingInterval(
        nextPeriodStart,
        current.billingInterval
      );

    const currentBillingPeriod =
      await client.query(
        `
          SELECT *
          FROM commercial_billing_periods
          WHERE organization_id = $1
            AND subscription_id = $2
            AND status = 'open'
          ORDER BY
            period_start DESC
          LIMIT 1
          FOR UPDATE
        `,
        [
          organizationId,
          subscriptionId,
        ]
      );

    if (
      currentBillingPeriod.rows.length === 0
    ) {
      throw new Error(
        "Commercial billing period not found for renewal"
      );
    }

    await client.query(
      `
        UPDATE commercial_billing_periods
        SET
          status = 'finalized',
          finalized_at = $3
        WHERE id = $1
          AND organization_id = $2
          AND status = 'open'
      `,
      [
        currentBillingPeriod.rows[0].id,
        organizationId,
        asOf,
      ]
    );

    const result =
      await client.query(
        `
          UPDATE commercial_subscriptions
          SET
            current_period_start = $3,
            current_period_end = $4,
            updated_at = NOW()
          WHERE id = $1
            AND organization_id = $2
            AND status = 'active'
          RETURNING *
        `,
        [
          subscriptionId,
          organizationId,
          nextPeriodStart,
          nextPeriodEnd,
        ]
      );

    if (
      result.rows.length === 0
    ) {
      throw new Error(
        "Commercial subscription could not be renewed"
      );
    }

    const renewal =
      mapSubscription(
        result.rows[0]
      );

    await insertCommercialBillingPeriod(
      client,
      renewal
    );

    await client.query(
      "COMMIT"
    );

    return renewal;
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    throw error;
  } finally {
    client.release();
  }
}
