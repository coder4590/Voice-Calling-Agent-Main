export type CommercialEnforcementReason =
  | "allowed"
  | "subscription_not_found"
  | "subscription_canceled"
  | "subscription_past_due"
  | "subscription_past_due_grace"
  | "entitlement_not_in_plan"
  | "allowance_exhausted";

export type CommercialEntitlementDecision = {
  allowed: boolean;

  reason:
    CommercialEnforcementReason;

  organizationId: string;

  subscriptionId: string;

  entitlementKey: string;

  allowanceKey: string | null;

  includedQuantity: number | null;

  consumedQuantity: number | null;

  remainingQuantity: number | null;
};

export type CommercialSubscriptionStateDecision = {
  allowed: boolean;

  reason:
    | "active"
    | "trialing"
    | "past_due"
    | "past_due_grace"
    | "canceled"
    | "subscription_not_found";

  organizationId: string;

  subscriptionId: string;

  status:
    | "trialing"
    | "active"
    | "past_due"
    | "canceled"
    | null;

  graceUntil: Date | null;
};

export type CommercialLimitDecision = {
  allowed: boolean;

  allowanceKey: string;

  includedQuantity: number;

  consumedQuantity: number;

  remainingQuantity: number;

  reason:
    | "within_limit"
    | "allowance_exhausted";
};

export type CommercialAdmissionDecision = {
  allowed: boolean;

  reason:
    CommercialEnforcementReason;

  organizationId: string;

  subscriptionId: string;

  operationKind:
    | "feature"
    | "api"
    | "runtime";

  operationKey: string;

  entitlementKey: string;

  allowanceKey: string | null;

  remainingQuantity: number | null;

  graceUntil: Date | null;
};
