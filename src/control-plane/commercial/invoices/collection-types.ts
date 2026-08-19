export type CommercialInvoiceCollectionStatus =
  | "not_due"
  | "due"
  | "past_due"
  | "collection"
  | "resolved";

export type CommercialInvoiceCollectionState = {
  id: string;

  organizationId: string;

  invoiceId: string;

  status:
    CommercialInvoiceCollectionStatus;

  graceUntil: Date | null;

  retryCount: number;

  lastRetryAt: Date | null;

  resolvedAt: Date | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
