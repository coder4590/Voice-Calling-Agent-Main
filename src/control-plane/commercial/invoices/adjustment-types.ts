export type CommercialInvoiceAdjustmentType =
  | "credit"
  | "debit";

export type CommercialInvoiceAdjustment = {
  id: string;

  organizationId: string;

  invoiceId: string;

  adjustmentType:
    CommercialInvoiceAdjustmentType;

  amountMinor: number;

  reason: string;

  reference: string | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
};
