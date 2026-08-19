import { db } from "../../../db/postgres/client";

import type {
  CommercialBillingPeriod,
} from "./types";

import type {
  CommercialBillingUsageReconciliation,
} from "./reconciliation-types";

import type {
  CommercialBillingCalculation,
} from "./calculation-types";

export async function reconcileCommercialBillingPeriodUsage(
  billingPeriod:
    CommercialBillingPeriod,
  calculation:
    CommercialBillingCalculation
): Promise<CommercialBillingUsageReconciliation> {
  if (
    billingPeriod.id !==
    calculation.billingPeriodId
  ) {
    throw new Error(
      "Billing calculation period mismatch"
    );
  }

  if (
    billingPeriod.organizationId !==
    calculation.organizationId
  ) {
    throw new Error(
      "Billing calculation organization mismatch"
    );
  }

  const result =
    await db.query(
      `
        SELECT
          metric,
          unit,
          COALESCE(
            SUM(quantity),
            0
          ) AS canonical_quantity
        FROM usage_events
        WHERE organization_id = $1
          AND recorded_at >= $2
          AND recorded_at < $3
        GROUP BY
          metric,
          unit
        ORDER BY
          metric ASC,
          unit ASC
      `,
      [
        billingPeriod.organizationId,
        billingPeriod.periodStart,
        billingPeriod.periodEnd,
      ]
    );

  const canonicalByMetric =
    new Map<
      string,
      number
    >();

  for (
    const row of result.rows
  ) {
    canonicalByMetric.set(
      `${row.metric}:${row.unit}`,
      Number(
        row.canonical_quantity
      )
    );
  }

  const rows =
    calculation.usageEvaluations.map(
      (evaluation) => {
        const canonicalQuantity =
          canonicalByMetric.get(
            `${evaluation.metric}:${evaluation.unit}`
          ) ?? 0;

        return {
          metric:
            evaluation.metric,

          unit:
            evaluation.unit,

          evaluatedQuantity:
            evaluation.consumedQuantity,

          canonicalQuantity,

          deltaQuantity:
            evaluation.consumedQuantity -
            canonicalQuantity,
        };
      }
    );

  return {
    billingPeriodId:
      billingPeriod.id,

    organizationId:
      billingPeriod.organizationId,

    subscriptionId:
      billingPeriod.subscriptionId,

    from:
      billingPeriod.periodStart,

    to:
      billingPeriod.periodEnd,

    matched:
      rows.every(
        (row) =>
          Math.abs(
            row.deltaQuantity
          ) <= 0.000001
      ),

    rows,
  };
}
