import type {
  CommercialInvoiceCollectionStatus,
} from "./collection-types";

const ALLOWED_COLLECTION_TRANSITIONS: Record<
  CommercialInvoiceCollectionStatus,
  readonly CommercialInvoiceCollectionStatus[]
> = {
  not_due: [
    "due",
    "resolved",
  ],

  due: [
    "past_due",
    "resolved",
  ],

  past_due: [
    "collection",
    "resolved",
  ],

  collection: [
    "resolved",
  ],

  resolved: [],
};

export function canTransitionCommercialInvoiceCollectionStatus(
  from: CommercialInvoiceCollectionStatus,
  to: CommercialInvoiceCollectionStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_COLLECTION_TRANSITIONS[
    from
  ].includes(to);
}

export function assertValidCommercialInvoiceCollectionStatusTransition(
  from: CommercialInvoiceCollectionStatus,
  to: CommercialInvoiceCollectionStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialInvoiceCollectionStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial invoice collection status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialInvoiceCollectionStatusTransitions(
  status: CommercialInvoiceCollectionStatus
): readonly CommercialInvoiceCollectionStatus[] {
  return ALLOWED_COLLECTION_TRANSITIONS[
    status
  ];
}
