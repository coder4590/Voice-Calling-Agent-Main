import type {
  CommercialBillingPeriodStatus,
} from "./types";

const ALLOWED_TRANSITIONS: Record<
  CommercialBillingPeriodStatus,
  readonly CommercialBillingPeriodStatus[]
> = {
  open: [
    "finalized",
  ],

  finalized: [],
};

export function canTransitionCommercialBillingPeriodStatus(
  from: CommercialBillingPeriodStatus,
  to: CommercialBillingPeriodStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_TRANSITIONS[from].includes(
    to
  );
}

export function assertValidCommercialBillingPeriodStatusTransition(
  from: CommercialBillingPeriodStatus,
  to: CommercialBillingPeriodStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialBillingPeriodStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial billing period status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialBillingPeriodStatusTransitions(
  status: CommercialBillingPeriodStatus
): readonly CommercialBillingPeriodStatus[] {
  return ALLOWED_TRANSITIONS[status];
}
