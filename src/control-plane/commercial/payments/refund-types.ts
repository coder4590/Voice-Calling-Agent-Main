import type {
  CommercialCurrency,
} from "../catalog/types";

export type CommercialPaymentRefundStatus =
  | "succeeded"
  | "failed"
  | "void";

export type CommercialPaymentRefund = {
  id: string;

  organizationId: string;

  paymentId: string;

  invoiceId: string;

  amountMinor: number;

  currency:
    CommercialCurrency;

  status:
    CommercialPaymentRefundStatus;

  provider: string;

  providerRefundId: string;

  reason: string | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
};
