import { db } from "../../../db/postgres/client";

import {
  getCommercialSubscription,
} from "../subscriptions/service";

import type {
  CommercialSubscription,
} from "../subscriptions/types";

import type {
  CommercialAllowanceEvaluation,
} from "./types";

export async function evaluateCommercialSubscriptionUsageForOrganization(
  organizationId: string,
  subscriptionId: string,
  from?: Date,
  to?: Date
): Promise<CommercialAllowanceEvaluation[]> {
  const subscription =
    await getCommercialSubscription(
      organizationId,
      subscriptionId
    );

  if (!subscription) {
    throw new Error(
      "Commercial subscription not found"
    );
  }

  return evaluateCommercialSubscriptionUsage(
    subscription,
    from ?? subscription.currentPeriodStart,
    to ?? subscription.currentPeriodEnd
  );
}

export async function evaluateCommercialSubscriptionUsage(
  subscription: CommercialSubscription,
  from: Date = subscription.currentPeriodStart,
  to: Date = subscription.currentPeriodEnd
): Promise<CommercialAllowanceEvaluation[]> {
  const allowances =
    subscription.catalogSnapshot
      .allowances;

  if (
    allowances.length === 0
  ) {
    return [];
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
          ) AS consumed_quantity
        FROM usage_events
        WHERE organization_id = $1
          AND recorded_at >= $2
          AND recorded_at < $3
        GROUP BY
          metric,
          unit
      `,
      [
        subscription.organizationId,
        from,
        to,
      ]
    );

  const consumedByMetric =
    new Map<
      string,
      number
    >();

  for (
    const row of result.rows
  ) {
    consumedByMetric.set(
      `${row.metric}:${row.unit}`,
      Number(
        row.consumed_quantity
      )
    );
  }

  return allowances.map(
    (allowance) => {
      const consumedQuantity =
        consumedByMetric.get(
          `${allowance.metric}:${allowance.unit}`
        ) ?? 0;

      const remainingQuantity =
        Math.max(
          0,
          allowance.includedQuantity -
            consumedQuantity
        );

      return {
        allowanceKey:
          allowance.key,

        metric:
          allowance.metric,

        unit:
          allowance.unit,

        includedQuantity:
          allowance.includedQuantity,

        consumedQuantity,

        remainingQuantity,

        exhausted:
          consumedQuantity >=
          allowance.includedQuantity,
      };
    }
  );
}
