import { db } from "../../../db/postgres/client";

import type {
  CommercialEnforcementAuditEntry,
} from "./reservation-types";

function mapAudit(
  row: any
): CommercialEnforcementAuditEntry {
  return {
    id:
      row.id,

    organizationId:
      row.organization_id,

    subscriptionId:
      row.subscription_id ??
      null,

    reservationId:
      row.reservation_id ??
      null,

    operationKind:
      row.operation_kind,

    operationKey:
      row.operation_key,

    action:
      row.action,

    decision:
      row.decision,

    allowanceKey:
      row.allowance_key ??
      null,

    quantity:
      row.quantity === null
        ? null
        : Number(
            row.quantity
          ),

    reason:
      row.reason ??
      null,

    metadata:
      row.metadata ?? {},

    createdAt:
      row.created_at,
  };
}

export async function listCommercialEnforcementAudit(
  organizationId: string,
  limit = 100
): Promise<CommercialEnforcementAuditEntry[]> {
  const safeLimit =
    Math.min(
      Math.max(
        limit,
        1
      ),
      500
    );

  const result =
    await db.query(
      `
        SELECT *
        FROM commercial_enforcement_audit
        WHERE organization_id = $1
        ORDER BY
          created_at DESC,
          id DESC
        LIMIT $2
      `,
      [
        organizationId,
        safeLimit,
      ]
    );

  return result.rows.map(
    mapAudit
  );
}
