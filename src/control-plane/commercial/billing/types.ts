import type {
  CommercialBillingInterval,
  CommercialCatalogSnapshot,
  CommercialCurrency,
} from "../catalog/types";

export type CommercialBillingPeriodStatus =
  | "open"
  | "finalized";

export type CommercialBillingPeriod = {
  id: string;

  organizationId: string;
  subscriptionId: string;

  planId: string;
  planVersionId: string;

  periodStart: Date;
  periodEnd: Date;

  billingInterval:
    CommercialBillingInterval;

  currency:
    CommercialCurrency;

  amountMinor: number;

  catalogSnapshot:
    CommercialCatalogSnapshot;

  status:
    CommercialBillingPeriodStatus;

  finalizedAt: Date | null;

  createdAt: Date;
};
