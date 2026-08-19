import type {
  CommercialBillingCalculation,
} from "./calculation-types";

import type {
  CommercialBillingPeriod,
} from "./types";

import type {
  CommercialBillingUsageReconciliation,
} from "./reconciliation-types";

import {
  getCurrentCommercialBillingPeriod,
  finalizeCommercialBillingPeriod,
} from "./service";

import {
  calculateCommercialBillingPeriod,
} from "./calculation-service";

import {
  reconcileCommercialBillingPeriodUsage,
} from "./reconciliation-service";

import {
  getCommercialSubscription,
} from "../subscriptions/service";

export type CommercialBillingOverview = {
  billingPeriod:
    CommercialBillingPeriod;

  calculation:
    CommercialBillingCalculation;

  reconciliation:
    CommercialBillingUsageReconciliation;
};

export async function getCommercialBillingOverview(
  organizationId: string,
  subscriptionId: string
): Promise<CommercialBillingOverview | null> {
  const billingPeriod =
    await getCurrentCommercialBillingPeriod(
      organizationId,
      subscriptionId
    );

  if (!billingPeriod) {
    return null;
  }

  const subscription =
    await getCommercialSubscription(
      organizationId,
      subscriptionId
    );

  if (!subscription) {
    return null;
  }

  const calculation =
    await calculateCommercialBillingPeriod(
      billingPeriod,
      subscription
    );

  const reconciliation =
    await reconcileCommercialBillingPeriodUsage(
      billingPeriod,
      calculation
    );

  return {
    billingPeriod,
    calculation,
    reconciliation,
  };
}

export async function finalizeCommercialBillingPeriodForOrganization(
  organizationId: string,
  subscriptionId: string,
  billingPeriodId: string,
  finalizedAt: Date
): Promise<CommercialBillingPeriod> {
  return finalizeCommercialBillingPeriod(
    organizationId,
    subscriptionId,
    billingPeriodId,
    finalizedAt
  );
}
