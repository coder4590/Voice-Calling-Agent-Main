import type {
  CommercialCurrency,
} from "../catalog/types";

export type CommercialPaymentStatus =
  | "pending"
  | "succeeded"
  | "failed"
  | "refunded"
  | "void";

export type CommercialPayment = {
  id: string;

  organizationId: string;
  invoiceId: string;

  amountMinor: number;

  currency:
    CommercialCurrency;

  status:
    CommercialPaymentStatus;

  provider: string;

  providerPaymentId: string;

  reference: string | null;

  attemptedAt: Date | null;

  completedAt: Date | null;

  failedAt: Date | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
