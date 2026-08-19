import type {
  CommercialCurrency,
} from "../catalog/types";

export type CommercialInvoiceStatus =
  | "draft"
  | "issued"
  | "void";

export type CommercialInvoicePaymentStatus =
  | "not_paid"
  | "partially_paid"
  | "paid";

export type CommercialInvoice = {
  id: string;

  organizationId: string;
  subscriptionId: string;
  billingPeriodId: string;

  invoiceNumber: string;

  issuedAt: Date | null;
  dueAt: Date | null;

  currency:
    CommercialCurrency;

  subtotalMinor: number;
  totalMinor: number;

  status:
    CommercialInvoiceStatus;

  paymentStatus:
    CommercialInvoicePaymentStatus;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
