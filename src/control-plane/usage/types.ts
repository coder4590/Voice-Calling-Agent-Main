export type UsageMeasurementQuality =
  | "measured"
  | "estimated";

export type UsageMetric =
  | "call_duration"
  | "input_tokens"
  | "output_tokens"
  | "total_tokens";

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

  measurementQuality:
    UsageMeasurementQuality;

  source: string;

  metadata: Record<string, unknown>;

  recordedAt: Date;

  idempotencyKey: string | null;
};


export type UsageAggregateRow = {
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


export type UsageReconciliationResult = {
  organizationId: string;
  from: Date;
  to: Date;

  checkedCalls: number;
  matchedCalls: number;
  mismatchedCalls: number;

  mismatches: Array<{
    callId: string;
    expectedDurationSeconds: number;
    recordedDurationSeconds: number;
    deltaSeconds: number;
  }>;
};

export type UsageHistoryQuery = {
  from: Date;
  to: Date;
  metric?: UsageMetric;
  provider?: string;
  agentId?: string;
  deploymentId?: string;
  callId?: string;
  limit?: number;
  offset?: number;
};
