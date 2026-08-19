import type {
  CommercialBillingInterval,
  CommercialCatalogSnapshot,
  CommercialCurrency,
} from "../catalog/types";

export type CommercialSubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled";

export type CommercialSubscription = {
  id: string;

  organizationId: string;

  planId: string;
  planVersionId: string;

  status:
    CommercialSubscriptionStatus;

  billingInterval:
    CommercialBillingInterval;

  currency:
    CommercialCurrency;

  amountMinor: number;

  catalogSnapshot:
    CommercialCatalogSnapshot;

  startedAt: Date;

  currentPeriodStart: Date;
  currentPeriodEnd: Date;

  canceledAt: Date | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
