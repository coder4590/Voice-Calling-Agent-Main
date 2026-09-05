
import { apiFetch } from "./client";

export type UsageMetric =
  | "call_duration"
  | "input_tokens"
  | "output_tokens"
  | "total_tokens";

export type UsageAggregate = {
  dimension: string;
  metric: UsageMetric;
  unit: string;
  quantity: number;
  eventCount: number;
};

export type UsageSummary = {
  eventCount: number;
  totalQuantity: number;
};

export type UsageEvent = {
  id: string;
  organizationId: string;
  agentId: string | null;
  revisionId: string | null;
  deploymentId: string | null;
  callId: string | null;
  provider: string | null;
  metric: UsageMetric;
  unit: string;
  quantity: number;
  measurementQuality: "measured" | "estimated";
  source: string;
  metadata: Record<string, unknown>;
  recordedAt: string;
  idempotencyKey: string | null;
};

export type UsageResponse = {
  from: string;
  to: string;
  summary: UsageSummary;
  byAgent: UsageAggregate[];
  byProvider: UsageAggregate[];
  byMetric: UsageAggregate[];
  events: UsageEvent[];
};

export async function getUsage(
  from: string,
  to: string,
): Promise<UsageResponse> {
  return apiFetch<UsageResponse>(
    `/api/usage?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
}
