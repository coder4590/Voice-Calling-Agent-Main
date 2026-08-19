import type {
  CommercialInvoicePaymentStatus,
  CommercialInvoiceStatus,
} from "./types";

const ALLOWED_STATUS_TRANSITIONS: Record<
  CommercialInvoiceStatus,
  readonly CommercialInvoiceStatus[]
> = {
  draft: [
    "issued",
    "void",
  ],

  issued: [
    "void",
  ],

  void: [],
};

const ALLOWED_PAYMENT_STATUS_TRANSITIONS: Record<
  CommercialInvoicePaymentStatus,
  readonly CommercialInvoicePaymentStatus[]
> = {
  not_paid: [
    "partially_paid",
    "paid",
  ],

  partially_paid: [
    "paid",
  ],

  paid: [],
};

export function canTransitionCommercialInvoiceStatus(
  from: CommercialInvoiceStatus,
  to: CommercialInvoiceStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_STATUS_TRANSITIONS[from].includes(
    to
  );
}

export function assertValidCommercialInvoiceStatusTransition(
  from: CommercialInvoiceStatus,
  to: CommercialInvoiceStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialInvoiceStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial invoice status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialInvoiceStatusTransitions(
  status: CommercialInvoiceStatus
): readonly CommercialInvoiceStatus[] {
  return ALLOWED_STATUS_TRANSITIONS[status];
}

export function canTransitionCommercialInvoicePaymentStatus(
  from: CommercialInvoicePaymentStatus,
  to: CommercialInvoicePaymentStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_PAYMENT_STATUS_TRANSITIONS[from].includes(
    to
  );
}

export function assertValidCommercialInvoicePaymentStatusTransition(
  from: CommercialInvoicePaymentStatus,
  to: CommercialInvoicePaymentStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialInvoicePaymentStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial invoice payment status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialInvoicePaymentStatusTransitions(
  status: CommercialInvoicePaymentStatus
): readonly CommercialInvoicePaymentStatus[] {
  return ALLOWED_PAYMENT_STATUS_TRANSITIONS[status];
}
