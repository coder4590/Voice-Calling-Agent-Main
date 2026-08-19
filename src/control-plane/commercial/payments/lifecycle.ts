import type {
  CommercialPaymentStatus,
} from "./types";

const ALLOWED_PAYMENT_STATUS_TRANSITIONS: Record<
  CommercialPaymentStatus,
  readonly CommercialPaymentStatus[]
> = {
  pending: [
    "succeeded",
    "failed",
    "void",
  ],

  succeeded: [
    "refunded",
  ],

  failed: [],

  refunded: [],

  void: [],
};

export function canTransitionCommercialPaymentStatus(
  from: CommercialPaymentStatus,
  to: CommercialPaymentStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_PAYMENT_STATUS_TRANSITIONS[
    from
  ].includes(to);
}

export function assertValidCommercialPaymentStatusTransition(
  from: CommercialPaymentStatus,
  to: CommercialPaymentStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialPaymentStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial payment status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialPaymentStatusTransitions(
  status: CommercialPaymentStatus
): readonly CommercialPaymentStatus[] {
  return ALLOWED_PAYMENT_STATUS_TRANSITIONS[
    status
  ];
}
