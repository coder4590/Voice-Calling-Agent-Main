import {
  getCommercialSubscription,
} from "../subscriptions/service";

import {
  resolveCommercialPlanVersion,
} from "../catalog/service";

import {
  evaluateCommercialSubscriptionUsage,
} from "../usage/service";

import {
  getCommercialInvoiceCollectionState,
} from "../invoices/collection-service";

import {
  getCachedCommercialAdmission,
  setCachedCommercialAdmission,
  getCachedCommercialSubscriptionState,
  setCachedCommercialSubscriptionState,
  getCachedCommercialEntitlement,
  setCachedCommercialEntitlement,
} from "./cache";

import type {
  CommercialEntitlementDecision,
  CommercialLimitDecision,
  CommercialAdmissionDecision,
  CommercialSubscriptionStateDecision,
} from "./types";

export async function evaluateCommercialSubscriptionState(
  organizationId: string,
  subscriptionId: string,
  now: Date = new Date(),
  invoiceId?: string
): Promise<CommercialSubscriptionStateDecision> {
  const cacheKey =
    [
      organizationId,
      subscriptionId,
      invoiceId ?? "",
      now.toISOString()
        .slice(
          0,
          13
        ),
    ].join(":");

  const cached =
    getCachedCommercialSubscriptionState(
      cacheKey
    );

  if (cached) {
    return cached;
  }

  try {
    const subscription =
    await getCommercialSubscription(
      organizationId,
      subscriptionId
    );

  if (!subscription) {
    return {
      allowed: false,
      reason:
        "subscription_not_found",
      organizationId,
      subscriptionId,
      status: null,
      graceUntil: null,
    };
  }

  if (
    subscription.status ===
    "canceled"
  ) {
    return {
      allowed: false,
      reason:
        "canceled",
      organizationId,
      subscriptionId,
      status:
        subscription.status,
      graceUntil: null,
    };
  }

  if (
    subscription.status ===
    "past_due"
  ) {
    if (invoiceId) {
      const collection =
        await getCommercialInvoiceCollectionState(
          organizationId,
          invoiceId
        );

      if (
        collection?.graceUntil &&
        collection.graceUntil > now
      ) {
        return {
          allowed: true,
          reason:
            "past_due_grace",
          organizationId,
          subscriptionId,
          status:
            subscription.status,
          graceUntil:
            collection.graceUntil,
        };
      }
    }

    return {
      allowed: false,
      reason:
        "past_due",
      organizationId,
      subscriptionId,
      status:
        subscription.status,
      graceUntil: null,
    };
  }

  const result: CommercialSubscriptionStateDecision = {
    allowed: true,
    reason:
      subscription.status ===
      "trialing"
        ? "trialing"
        : "active",
    organizationId,
    subscriptionId,
    status:
      subscription.status,
    graceUntil: null,
  };

    return setCachedCommercialSubscriptionState(
      cacheKey,
      result
    );
  } catch {
    const result: CommercialSubscriptionStateDecision = {
      allowed: false,
      reason:
        "subscription_not_found",
      organizationId,
      subscriptionId,
      status: null,
      graceUntil: null,
    };

    return result;
  }
}

export async function evaluateCommercialEntitlement(
  input: {
    organizationId: string;
    subscriptionId: string;
    entitlementKey: string;
    invoiceId?: string;
    now?: Date;
  }
): Promise<CommercialEntitlementDecision> {
  const cacheKey =
    [
      input.organizationId,
      input.subscriptionId,
      input.entitlementKey,
      input.invoiceId ?? "",
    ].join(":");

  const cached =
    getCachedCommercialEntitlement(
      cacheKey
    );

  if (cached) {
    return cached;
  }

  try {
    const state =
      await evaluateCommercialSubscriptionState(
        input.organizationId,
        input.subscriptionId,
        input.now ??
          new Date(),
        input.invoiceId
      );

  if (!state.allowed) {
    return {
      allowed: false,
      reason:
        state.reason ===
        "subscription_not_found"
          ? "subscription_not_found"
          : state.reason ===
            "past_due"
            ? "subscription_past_due"
            : state.reason ===
              "canceled"
              ? "subscription_canceled"
              : "subscription_past_due",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      allowanceKey: null,
      includedQuantity: null,
      consumedQuantity: null,
      remainingQuantity: null,
    };
  }

  const subscription =
    await getCommercialSubscription(
      input.organizationId,
      input.subscriptionId
    );

  if (!subscription) {
    return {
      allowed: false,
      reason:
        "subscription_not_found",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      allowanceKey: null,
      includedQuantity: null,
      consumedQuantity: null,
      remainingQuantity: null,
    };
  }

  const planVersion =
    await resolveCommercialPlanVersion(
      subscription.planId,
      subscription.currentPeriodStart
    );

  if (!planVersion) {
    return {
      allowed: false,
      reason:
        "entitlement_not_in_plan",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      allowanceKey: null,
      includedQuantity: null,
      consumedQuantity: null,
      remainingQuantity: null,
    };
  }

  const hasEntitlement =
    planVersion.entitlementKeys.includes(
      input.entitlementKey
    );

  if (!hasEntitlement) {
    return {
      allowed: false,
      reason:
        "entitlement_not_in_plan",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      allowanceKey: null,
      includedQuantity: null,
      consumedQuantity: null,
      remainingQuantity: null,
    };
  }

  const result: CommercialEntitlementDecision = {
    allowed: true,
    reason:
      "allowed",
    organizationId:
      input.organizationId,
    subscriptionId:
      input.subscriptionId,
    entitlementKey:
      input.entitlementKey,
    allowanceKey: null,
    includedQuantity: null,
    consumedQuantity: null,
    remainingQuantity: null,
  };

    return setCachedCommercialEntitlement(
      cacheKey,
      result
    );
  } catch {
    return {
      allowed: false,
      reason:
        "subscription_not_found",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      allowanceKey: null,
      includedQuantity: null,
      consumedQuantity: null,
      remainingQuantity: null,
    };
  }
}

export async function evaluateCommercialLimit(
  input: {
    organizationId: string;
    subscriptionId: string;
    allowanceKey: string;
  }
): Promise<CommercialLimitDecision> {
  const subscription =
    await getCommercialSubscription(
      input.organizationId,
      input.subscriptionId
    );

  if (!subscription) {
    return {
      allowed: false,
      allowanceKey:
        input.allowanceKey,
      includedQuantity: 0,
      consumedQuantity: 0,
      remainingQuantity: 0,
      reason:
        "allowance_exhausted",
    };
  }

  const evaluations =
    await evaluateCommercialSubscriptionUsage(
      subscription
    );

  const allowance =
    evaluations.find(
      (entry) =>
        entry.allowanceKey ===
        input.allowanceKey
    );

  if (!allowance) {
    return {
      allowed: false,
      allowanceKey:
        input.allowanceKey,
      includedQuantity: 0,
      consumedQuantity: 0,
      remainingQuantity: 0,
      reason:
        "allowance_exhausted",
    };
  }

  return {
    allowed:
      allowance.remainingQuantity >
      0,

    allowanceKey:
      allowance.allowanceKey,

    includedQuantity:
      allowance.includedQuantity,

    consumedQuantity:
      allowance.consumedQuantity,

    remainingQuantity:
      allowance.remainingQuantity,

    reason:
      allowance.remainingQuantity >
      0
        ? "within_limit"
        : "allowance_exhausted",
  };
}

export async function evaluateCommercialAdmission(
  input: {
    organizationId: string;
    subscriptionId: string;
    operationKind:
      | "feature"
      | "api"
      | "runtime";
    operationKey: string;
    entitlementKey: string;
    allowanceKey?: string;
    invoiceId?: string;
    now?: Date;
  }
): Promise<CommercialAdmissionDecision> {
  const cacheKey =
    [
      input.organizationId,
      input.subscriptionId,
      input.operationKind,
      input.operationKey,
      input.entitlementKey,
      input.allowanceKey ?? "",
      input.invoiceId ?? "",
    ].join(":");

  const cached =
    getCachedCommercialAdmission(
      cacheKey
    );

  if (cached) {
    return cached;
  }

  try {
    const entitlement =
    await evaluateCommercialEntitlement({
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      entitlementKey:
        input.entitlementKey,
      invoiceId:
        input.invoiceId,
      now:
        input.now,
    });

  if (!entitlement.allowed) {
    const state =
      await evaluateCommercialSubscriptionState(
        input.organizationId,
        input.subscriptionId,
        input.now ??
          new Date(),
        input.invoiceId
      );

    return setCachedCommercialAdmission(
      cacheKey,
      {
        allowed: false,
        reason:
          entitlement.reason,
        organizationId:
          input.organizationId,
        subscriptionId:
          input.subscriptionId,
        operationKind:
          input.operationKind,
        operationKey:
          input.operationKey,
        entitlementKey:
          input.entitlementKey,
        allowanceKey:
          null,
        remainingQuantity:
          null,
        graceUntil:
          state.graceUntil,
      }
    );
  }

  if (
    input.allowanceKey
  ) {
    const limit =
      await evaluateCommercialLimit({
        organizationId:
          input.organizationId,
        subscriptionId:
          input.subscriptionId,
        allowanceKey:
          input.allowanceKey,
      });

    if (!limit.allowed) {
      return setCachedCommercialAdmission(
        cacheKey,
        {
          allowed: false,
          reason:
            "allowance_exhausted",
          organizationId:
            input.organizationId,
          subscriptionId:
            input.subscriptionId,
          operationKind:
            input.operationKind,
          operationKey:
            input.operationKey,
          entitlementKey:
            input.entitlementKey,
          allowanceKey:
            limit.allowanceKey,
          remainingQuantity:
            limit.remainingQuantity,
          graceUntil: null,
        }
      );
    }

    return setCachedCommercialAdmission(
      cacheKey,
      {
        allowed: true,
        reason:
          "allowed",
        organizationId:
          input.organizationId,
        subscriptionId:
          input.subscriptionId,
        operationKind:
          input.operationKind,
        operationKey:
          input.operationKey,
        entitlementKey:
          input.entitlementKey,
        allowanceKey:
          limit.allowanceKey,
        remainingQuantity:
          limit.remainingQuantity,
        graceUntil: null,
      }
    );
  }

  const state =
    await evaluateCommercialSubscriptionState(
      input.organizationId,
      input.subscriptionId,
      input.now ??
        new Date(),
      input.invoiceId
    );

    return setCachedCommercialAdmission(
      cacheKey,
      {
        allowed: true,
        reason:
          "allowed",
        organizationId:
          input.organizationId,
        subscriptionId:
          input.subscriptionId,
        operationKind:
          input.operationKind,
        operationKey:
          input.operationKey,
        entitlementKey:
          input.entitlementKey,
        allowanceKey:
          null,
        remainingQuantity:
          null,
        graceUntil:
          state.graceUntil,
      }
    );
  } catch {
    return {
      allowed: false,
      reason:
        "subscription_not_found",
      organizationId:
        input.organizationId,
      subscriptionId:
        input.subscriptionId,
      operationKind:
        input.operationKind,
      operationKey:
        input.operationKey,
      entitlementKey:
        input.entitlementKey,
      allowanceKey:
        input.allowanceKey ??
        null,
      remainingQuantity:
        null,
      graceUntil:
        null,
    };
  }
}

export async function assertCommercialAdmission(
  input: Parameters<
    typeof evaluateCommercialAdmission
  >[0]
): Promise<CommercialAdmissionDecision> {
  const decision =
    await evaluateCommercialAdmission(
      input
    );

  if (!decision.allowed) {
    throw new Error(
      `Commercial admission denied: ${decision.reason}`
    );
  }

  return decision;
}

export async function evaluateCommercialFeatureGate(
  input: {
    organizationId: string;
    subscriptionId: string;
    featureKey: string;
    invoiceId?: string;
    now?: Date;
  }
): Promise<CommercialAdmissionDecision> {
  return evaluateCommercialAdmission({
    organizationId:
      input.organizationId,
    subscriptionId:
      input.subscriptionId,
    operationKind:
      "feature",
    operationKey:
      input.featureKey,
    entitlementKey:
      input.featureKey,
    invoiceId:
      input.invoiceId,
    now:
      input.now,
  });
}

export async function evaluateCommercialApiGate(
  input: {
    organizationId: string;
    subscriptionId: string;
    operationKey: string;
    entitlementKey: string;
    allowanceKey?: string;
    invoiceId?: string;
    now?: Date;
  }
): Promise<CommercialAdmissionDecision> {
  return evaluateCommercialAdmission({
    organizationId:
      input.organizationId,
    subscriptionId:
      input.subscriptionId,
    operationKind:
      "api",
    operationKey:
      input.operationKey,
    entitlementKey:
      input.entitlementKey,
    allowanceKey:
      input.allowanceKey,
    invoiceId:
      input.invoiceId,
    now:
      input.now,
  });
}

export async function evaluateCommercialRuntimeGate(
  input: {
    organizationId: string;
    subscriptionId: string;
    operationKey: string;
    entitlementKey: string;
    allowanceKey?: string;
    invoiceId?: string;
    now?: Date;
  }
): Promise<CommercialAdmissionDecision> {
  return evaluateCommercialAdmission({
    organizationId:
      input.organizationId,
    subscriptionId:
      input.subscriptionId,
    operationKind:
      "runtime",
    operationKey:
      input.operationKey,
    entitlementKey:
      input.entitlementKey,
    allowanceKey:
      input.allowanceKey,
    invoiceId:
      input.invoiceId,
    now:
      input.now,
  });
}
