export type CommercialPaymentReconciliation = {
  invoiceId: string;
  organizationId: string;

  invoiceTotalMinor: number;
  allocatedSucceededMinor: number;
  outstandingMinor: number;

  invoiceCurrency: string;

  mismatchedPaymentCount: number;
  orphanedAllocationCount: number;

  matched: boolean;
};
