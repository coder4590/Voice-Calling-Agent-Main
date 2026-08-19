import type {
  CommercialCurrency,
} from "../catalog/types";

export type CommercialCreditStatus =
  | "available"
  | "exhausted"
  | "void";

export type CommercialCredit = {
  id: string;

  organizationId: string;

  amountMinor: number;

  currency:
    CommercialCurrency;

  status:
    CommercialCreditStatus;

  source: string;

  reference: string | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
