import type {
  UsageMetric,
} from "../../usage/types";

export type CommercialBillingUsageReconciliationRow = {
  metric: UsageMetric;
  unit: string;

  evaluatedQuantity: number;
  canonicalQuantity: number;

  deltaQuantity: number;
};

export type CommercialBillingUsageReconciliation = {
  billingPeriodId: string;

  organizationId: string;
  subscriptionId: string;

  from: Date;
  to: Date;

  matched: boolean;

  rows:
    CommercialBillingUsageReconciliationRow[];
};
