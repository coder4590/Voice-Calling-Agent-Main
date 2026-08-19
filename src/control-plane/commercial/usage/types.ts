import type { UsageMetric } from "../../usage/types";

export type CommercialAllowanceEvaluation = {
  allowanceKey: string;

  metric: UsageMetric;

  unit: string;

  includedQuantity: number;

  consumedQuantity: number;

  remainingQuantity: number;

  exhausted: boolean;
};
