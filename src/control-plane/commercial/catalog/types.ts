import type { UsageMetric } from "../../usage/types";

export type CommercialPlanStatus =
  | "draft"
  | "active"
  | "archived";

export type CommercialPlanVisibility =
  | "public"
  | "private";

export type CommercialBillingInterval =
  | "monthly"
  | "yearly";

export type CommercialPlan = {
  id: string;

  key: string;
  name: string;
  description: string;

  status: CommercialPlanStatus;
  visibility: CommercialPlanVisibility;

  metadata: Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};

export type CommercialPlanVersion = {
  id: string;

  planId: string;

  version: number;

  effectiveFrom: Date;
  effectiveUntil: Date | null;

  entitlementKeys: string[];
  allowanceKeys: string[];

  metadata: Record<string, unknown>;

  createdAt: Date;
};

export type CommercialPrice = {
  id: string;

  planVersionId: string;

  currency: CommercialCurrency;

  billingInterval:
    CommercialBillingInterval;

  amountMinor: number;

  metadata: Record<string, unknown>;

  createdAt: Date;
};

export type CommercialEntitlement = {
  key: string;

  name: string;
  description: string;

  metadata: Record<string, unknown>;
};

export type CommercialUsageAllowance = {
  key: string;

  metric: UsageMetric;
  unit: string;

  includedQuantity: number;

  metadata: Record<string, unknown>;
};


export const SUPPORTED_COMMERCIAL_CURRENCIES =
  ["PKR", "USD"] as const;

export type CommercialCurrency =
  (typeof SUPPORTED_COMMERCIAL_CURRENCIES)[number];


export type CommercialCatalogSnapshotPrice = {
  id: string;
  currency: CommercialCurrency;
  billingInterval:
    CommercialBillingInterval;
  amountMinor: number;
  metadata: Record<string, unknown>;
};

export type CommercialCatalogSnapshotEntitlement = {
  key: string;
  name: string;
  description: string;
  metadata: Record<string, unknown>;
};

export type CommercialCatalogSnapshotAllowance = {
  key: string;
  metric: UsageMetric;
  unit: string;
  includedQuantity: number;
  metadata: Record<string, unknown>;
};

export type CommercialCatalogSnapshot = {
  plan: CommercialPlan;

  planVersion: CommercialPlanVersion;

  prices:
    CommercialCatalogSnapshotPrice[];

  entitlements:
    CommercialCatalogSnapshotEntitlement[];

  allowances:
    CommercialCatalogSnapshotAllowance[];

  capturedAt: Date;

  snapshotVersion: 1;
};
