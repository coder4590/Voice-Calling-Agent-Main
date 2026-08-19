import { db } from "../../../db/postgres/client";

import {
  getCommercialSubscription,
} from "../subscriptions/service";

import type {
  CommercialUsageReservation,
} from "./reservation-types";

function mapReservation(
  row: any
): CommercialUsageReservation {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    subscriptionId:
      row.subscription_id,

    allowanceKey:
      row.allowance_key,

    metric:
      row.metric,

    unit:
      row.unit,

    quantity:
      Number(
        row.quantity
      ),

    status:
      row.status,

    idempotencyKey:
      row.idempotency_key,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,

    committedAt:
      row.committed_at ??
      null,

    releasedAt:
      row.released_at ??
      null,

    metadata:
      row.metadata ?? {},
  };
}

async function recordAudit(
  client: any,
  input: {
    organizationId: string;
    subscriptionId?: string | null;
    reservationId?: string | null;
    operationKind: string;
    operationKey: string;
    action: string;
    decision: string;
    allowanceKey?: string | null;
    quantity?: number | null;
    reason?: string | null;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await client.query(
    `
      INSERT INTO commercial_enforcement_audit (
        organization_id,
        subscription_id,
        reservation_id,
        operation_kind,
        operation_key,
        action,
        decision,
        allowance_key,
        quantity,
        reason,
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
        $11
      )
    `,
    [
      input.organizationId,
      input.subscriptionId ??
        null,
      input.reservationId ??
        null,
      input.operationKind,
      input.operationKey,
      input.action,
      input.decision,
      input.allowanceKey ??
        null,
      input.quantity ??
        null,
      input.reason ??
        null,
      JSON.stringify(
        input.metadata ?? {}
      ),
    ]
  );
}

export async function reserveCommercialUsage(
  input: {
    organizationId: string;
    subscriptionId: string;
    allowanceKey: string;
    quantity: number;
    operationKind:
      | "feature"
      | "api"
      | "runtime";
    operationKey: string;
    idempotencyKey: string;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialUsageReservation> {
  if (
    !Number.isFinite(
      input.quantity
    ) ||
    input.quantity <= 0
  ) {
    throw new Error(
      "Commercial usage reservation quantity must be positive"
    );
  }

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
          FROM commercial_usage_reservations
          WHERE organization_id = $1
            AND idempotency_key = $2
          LIMIT 1
          FOR UPDATE
        `,
        [
          input.organizationId,
          input.idempotencyKey,
        ]
      );

    if (
      existing.rows.length > 0
    ) {
      const existingReservation =
        existing.rows[0];

      if (
        existingReservation.subscription_id !==
        input.subscriptionId ||
        existingReservation.allowance_key !==
        input.allowanceKey ||
        Number(
          existingReservation.quantity
        ) !==
        input.quantity
      ) {
        throw new Error(
          "Commercial usage reservation idempotency identity mismatch"
        );
      }

      await client.query(
        "COMMIT"
      );

      return mapReservation(
        existingReservation
      );
    }

    const subscription =
      await getCommercialSubscription(
        input.organizationId,
        input.subscriptionId
      );

    if (!subscription) {
      await recordAudit(
        client,
        {
          organizationId:
            input.organizationId,
          subscriptionId:
            input.subscriptionId,
          operationKind:
            input.operationKind,
          operationKey:
            input.operationKey,
          action:
            "reserve",
          decision:
            "denied",
          allowanceKey:
            input.allowanceKey,
          quantity:
            input.quantity,
          reason:
            "subscription_not_found",
        }
      );

      await client.query(
        "COMMIT"
      );

      throw new Error(
        "Commercial subscription not found"
      );
    }

    const lockedSubscription =
      await client.query(
        `
          SELECT *
          FROM commercial_subscriptions
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          input.subscriptionId,
          input.organizationId,
        ]
      );

    if (
      lockedSubscription.rows.length ===
      0
    ) {
      throw new Error(
        "Commercial subscription not found"
      );
    }

    if (
      lockedSubscription.rows[0]
        .status === "canceled"
    ) {
      await recordAudit(
        client,
        {
          organizationId:
            input.organizationId,
          subscriptionId:
            input.subscriptionId,
          operationKind:
            input.operationKind,
          operationKey:
            input.operationKey,
          action:
            "reserve",
          decision:
            "denied",
          allowanceKey:
            input.allowanceKey,
          quantity:
            input.quantity,
          reason:
            "subscription_canceled",
        }
      );

      await client.query(
        "COMMIT"
      );

      throw new Error(
        "Commercial subscription is canceled"
      );
    }

    const allowance =
      subscription.catalogSnapshot
        .allowances.find(
          (item) =>
            item.key ===
            input.allowanceKey
        );

    if (!allowance) {
      await recordAudit(
        client,
        {
          organizationId:
            input.organizationId,
          subscriptionId:
            input.subscriptionId,
          operationKind:
            input.operationKind,
          operationKey:
            input.operationKey,
          action:
            "reserve",
          decision:
            "denied",
          allowanceKey:
            input.allowanceKey,
          quantity:
            input.quantity,
          reason:
            "allowance_not_found",
        }
      );

      await client.query(
        "COMMIT"
      );

      throw new Error(
        `Commercial allowance not found: ${input.allowanceKey}`
      );
    }

    const usage =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(quantity),
              0
            ) AS consumed_quantity
          FROM usage_events
          WHERE organization_id = $1
            AND metric = $2
            AND unit = $3
            AND recorded_at >= $4
            AND recorded_at < $5
        `,
        [
          input.organizationId,
          allowance.metric,
          allowance.unit,
          subscription.currentPeriodStart,
          subscription.currentPeriodEnd,
        ]
      );

    const consumed =
      Number(
        usage.rows[0]
          .consumed_quantity
      );

    const reservations =
      await client.query(
        `
          SELECT
            COALESCE(
              SUM(quantity),
              0
            ) AS reserved_quantity
          FROM commercial_usage_reservations
          WHERE organization_id = $1
            AND subscription_id = $2
            AND allowance_key = $3
            AND status = 'reserved'
        `,
        [
          input.organizationId,
          input.subscriptionId,
          input.allowanceKey,
        ]
      );

    const reserved =
      Number(
        reservations.rows[0]
          .reserved_quantity
      );

    const remaining =
      Math.max(
        0,
        allowance.includedQuantity -
          consumed -
          reserved
      );

    if (
      input.quantity >
      remaining
    ) {
      await recordAudit(
        client,
        {
          organizationId:
            input.organizationId,
          subscriptionId:
            input.subscriptionId,
          operationKind:
            input.operationKind,
          operationKey:
            input.operationKey,
          action:
            "reserve",
          decision:
            "denied",
          allowanceKey:
            input.allowanceKey,
          quantity:
            input.quantity,
          reason:
            "allowance_exhausted",
          metadata: {
            includedQuantity:
              allowance.includedQuantity,
            consumedQuantity:
              consumed,
            reservedQuantity:
              reserved,
            remainingQuantity:
              remaining,
          },
        }
      );

      await client.query(
        "COMMIT"
      );

      throw new Error(
        "Commercial allowance exhausted"
      );
    }

    const result =
      await client.query(
        `
          INSERT INTO commercial_usage_reservations (
            organization_id,
            subscription_id,
            allowance_key,
            metric,
            unit,
            quantity,
            status,
            idempotency_key,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6,
            'reserved',
            $7,
            $8
          )
          RETURNING *
        `,
        [
          input.organizationId,
          input.subscriptionId,
          input.allowanceKey,
          allowance.metric,
          allowance.unit,
          input.quantity,
          input.idempotencyKey,
          JSON.stringify(
            input.metadata ?? {}
          ),
        ]
      );

    const reservation =
      mapReservation(
        result.rows[0]
      );

    await recordAudit(
      client,
      {
        organizationId:
          input.organizationId,
        subscriptionId:
          input.subscriptionId,
        reservationId:
          reservation.id,
        operationKind:
          input.operationKind,
        operationKey:
          input.operationKey,
        action:
          "reserve",
        decision:
          "allowed",
        allowanceKey:
          input.allowanceKey,
        quantity:
          input.quantity,
      }
    );

    await client.query(
      "COMMIT"
    );

    return reservation;
  } catch (error) {
    await client.query(
      "ROLLBACK"
    );

    throw error;
  } finally {
    client.release();
  }
}

export async function commitCommercialUsageReservation(
  input: {
    organizationId: string;
    reservationId: string;
    agentId?: string | null;
    revisionId?: string | null;
    deploymentId?: string | null;
    callId?: string | null;
    provider?: string | null;
    measurementQuality?:
      | "measured"
      | "estimated"
      | "inferred";
    source: string;
    metadata?: Record<string, unknown>;
  }
): Promise<CommercialUsageReservation> {
  const client =
    await db.connect();

  try {
    await client.query(
      "BEGIN"
    );

    const result =
      await client.query(
        `
          SELECT *
          FROM commercial_usage_reservations
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          input.reservationId,
          input.organizationId,
        ]
      );

    if (
      result.rows.length === 0
    ) {
      throw new Error(
        "Commercial usage reservation not found"
      );
    }

    const reservation =
      result.rows[0];

    if (
      reservation.status ===
      "released"
    ) {
      throw new Error(
        "Released commercial usage reservation cannot be committed"
      );
    }

    if (
      reservation.status ===
      "committed"
    ) {
      await client.query(
        "COMMIT"
      );

      return mapReservation(
        reservation
      );
    }

    await client.query(
      `
        INSERT INTO usage_events (
          organization_id,
          agent_id,
          revision_id,
          deployment_id,
          call_id,
          provider,
          metric,
          unit,
          quantity,
          measurement_quality,
          source,
          metadata,
          idempotency_key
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
        ON CONFLICT (
          organization_id,
          idempotency_key
        )
        WHERE idempotency_key IS NOT NULL
        DO UPDATE SET
          recorded_at =
            usage_events.recorded_at
      `,
      [
        input.organizationId,
        input.agentId ??
          null,
        input.revisionId ??
          null,
        input.deploymentId ??
          null,
        input.callId ??
          null,
        input.provider ??
          null,
        reservation.metric,
        reservation.unit,
        reservation.quantity,
        input.measurementQuality ??
          "measured",
        input.source,
        JSON.stringify(
          input.metadata ?? {}
        ),
        `commercial-reservation:${reservation.id}`,
      ]
    );

    const updated =
      await client.query(
        `
          UPDATE commercial_usage_reservations
          SET
            status = 'committed',
            committed_at = NOW(),
            updated_at = NOW()
          WHERE id = $1
            AND organization_id = $2
          RETURNING *
        `,
        [
          input.reservationId,
          input.organizationId,
        ]
      );

    await recordAudit(
      client,
      {
        organizationId:
          input.organizationId,
        reservationId:
          input.reservationId,
        operationKind:
          "runtime",
        operationKey:
          "usage.commit",
        action:
          "commit",
        decision:
          "allowed",
        allowanceKey:
          reservation.allowance_key,
        quantity:
          Number(
            reservation.quantity
          ),
      }
    );

    await client.query(
      "COMMIT"
    );

    return mapReservation(
      updated.rows[0]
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

export async function releaseCommercialUsageReservation(
  input: {
    organizationId: string;
    reservationId: string;
    reason?: string;
  }
): Promise<CommercialUsageReservation> {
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
          FROM commercial_usage_reservations
          WHERE id = $1
            AND organization_id = $2
          FOR UPDATE
        `,
        [
          input.reservationId,
          input.organizationId,
        ]
      );

    if (
      existing.rows.length ===
      0
    ) {
      throw new Error(
        "Commercial usage reservation not found"
      );
    }

    if (
      existing.rows[0].status ===
      "committed"
    ) {
      throw new Error(
        "Committed commercial usage reservation cannot be released"
      );
    }

    if (
      existing.rows[0].status ===
      "released"
    ) {
      await client.query(
        "COMMIT"
      );

      return mapReservation(
        existing.rows[0]
      );
    }

    const updated =
      await client.query(
        `
          UPDATE commercial_usage_reservations
          SET
            status = 'released',
            released_at = NOW(),
            updated_at = NOW()
          WHERE id = $1
            AND organization_id = $2
          RETURNING *
        `,
        [
          input.reservationId,
          input.organizationId,
        ]
      );

    await recordAudit(
      client,
      {
        organizationId:
          input.organizationId,
        reservationId:
          input.reservationId,
        operationKind:
          "runtime",
        operationKey:
          "usage.release",
        action:
          "release",
        decision:
          "allowed",
        allowanceKey:
          updated.rows[0]
            .allowance_key,
        quantity:
          Number(
            updated.rows[0].quantity
          ),
        reason:
          input.reason ??
          null,
      }
    );

    await client.query(
      "COMMIT"
    );

    return mapReservation(
      updated.rows[0]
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

export async function getCommercialUsageReservation(
  organizationId: string,
  reservationId: string
): Promise<CommercialUsageReservation | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_usage_reservations
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        reservationId,
      ]
    );

  if (
    result.rows.length === 0
  ) {
    return null;
  }

  return mapReservation(
    result.rows[0]
  );
}
