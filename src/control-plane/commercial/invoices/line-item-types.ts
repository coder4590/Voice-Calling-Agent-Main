import type {
  CommercialCurrency,
} from "../catalog/types";

export type CommercialInvoiceLineItem = {
  id: string;

  invoiceId: string;

  lineNumber: number;

  description: string;

  quantity: number;

  unitPriceMinor: number;

  lineTotalMinor: number;

  currency:
    CommercialCurrency;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
};
