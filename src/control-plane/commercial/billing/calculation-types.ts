import type {
  CommercialCatalogSnapshot,
  CommercialCurrency,
} from "../catalog/types";

import type {
  CommercialAllowanceEvaluation,
} from "../usage/types";

export type CommercialBillingCalculation = {
  billingPeriodId: string;

  organizationId: string;
  subscriptionId: string;

  currency: CommercialCurrency;

  baseChargeMinor: number;

  usageEvaluations:
    CommercialAllowanceEvaluation[];

  totalChargeMinor: number;

  catalogSnapshot:
    CommercialCatalogSnapshot;
};
