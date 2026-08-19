export type CommercialInvoiceReconciliation = {
  invoiceId: string;
  organizationId: string;
  billingPeriodId: string;
  subscriptionId: string;

  matched: boolean;

  billingPeriodAmountMinor: number;
  invoiceSubtotalMinor: number;
  invoiceTotalMinor: number;
  lineItemsTotalMinor: number;

  billingPeriodCurrency: string;
  invoiceCurrency: string;

  identityMatched: boolean;
  currencyMatched: boolean;
  totalsMatched: boolean;
};
