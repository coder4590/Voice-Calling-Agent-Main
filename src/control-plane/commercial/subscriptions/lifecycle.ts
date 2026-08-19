import type {
  CommercialSubscriptionStatus,
} from "./types";

const ALLOWED_TRANSITIONS: Record<
  CommercialSubscriptionStatus,
  readonly CommercialSubscriptionStatus[]
> = {
  trialing: [
    "active",
    "canceled",
  ],

  active: [
    "past_due",
    "canceled",
  ],

  past_due: [
    "active",
    "canceled",
  ],

  canceled: [],
};

export function canTransitionCommercialSubscriptionStatus(
  from: CommercialSubscriptionStatus,
  to: CommercialSubscriptionStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidCommercialSubscriptionStatusTransition(
  from: CommercialSubscriptionStatus,
  to: CommercialSubscriptionStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialSubscriptionStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial subscription status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialSubscriptionStatusTransitions(
  status: CommercialSubscriptionStatus
): readonly CommercialSubscriptionStatus[] {
  return ALLOWED_TRANSITIONS[status];
}
