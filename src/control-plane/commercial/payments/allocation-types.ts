export type CommercialPaymentAllocation = {
  id: string;

  organizationId: string;

  paymentId: string;

  invoiceId: string;

  amountMinor: number;

  createdAt: Date;
};
