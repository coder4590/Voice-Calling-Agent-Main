import type {
  CommercialBillingPeriod,
} from "./types";

import type {
  CommercialBillingCalculation,
} from "./calculation-types";

import {
  evaluateCommercialSubscriptionUsageForOrganization,
} from "../usage/service";

import type {
  CommercialSubscription,
} from "../subscriptions/types";

export async function calculateCommercialBillingPeriod(
  billingPeriod:
    CommercialBillingPeriod,
  subscription:
    CommercialSubscription
): Promise<CommercialBillingCalculation> {
  if (
    billingPeriod.subscriptionId !==
    subscription.id
  ) {
    throw new Error(
      "Billing period subscription mismatch"
    );
  }

  if (
    billingPeriod.organizationId !==
    subscription.organizationId
  ) {
    throw new Error(
      "Billing period organization mismatch"
    );
  }

  const usageEvaluations =
    await evaluateCommercialSubscriptionUsageForOrganization(
      subscription.organizationId,
      subscription.id,
      billingPeriod.periodStart,
      billingPeriod.periodEnd
    );

  const baseChargeMinor =
    billingPeriod.amountMinor;

  const totalChargeMinor =
    baseChargeMinor;

  return {
    billingPeriodId:
      billingPeriod.id,

    organizationId:
      billingPeriod.organizationId,

    subscriptionId:
      billingPeriod.subscriptionId,

    currency:
      billingPeriod.currency,

    baseChargeMinor,

    usageEvaluations,

    totalChargeMinor,

    catalogSnapshot:
      billingPeriod.catalogSnapshot,
  };
}
