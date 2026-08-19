export type AnalyticsPeriod = {
  from: Date;
  to: Date;
};

export type CallVolumeMetric = {
  totalCalls: number;
  inboundCalls: number;
  outboundCalls: number;
};

export type AnswerRateMetric = {
  totalCalls: number;
  answeredCalls: number;
  answerRate: number | null;
};


export type CompletionRateMetric = {
  totalCalls: number;
  completedCalls: number;
  completionRate: number | null;
};

export type FailureRateMetric = {
  totalCalls: number;
  failedCalls: number;
  failureRate: number | null;
};

export type AverageCallDurationMetric = {
  eligibleCalls: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number | null;
};

export type AgentUtilizationMetric = {
  agentId: string;
  totalCallSeconds: number;
  utilizationRatio: number;
};

export type DeploymentHealthMetric = {
  totalDeployments: number;
  healthyDeployments: number;
  degradedDeployments: number;
  unhealthyDeployments: number;
  unknownDeployments: number;
};


export type OutcomeAggregationMetric = {
  outcomeKey: string;
  outcomeCategory: "generic" | "business";
  totalCalls: number;
};

export type CallDimensionMetric = {
  dimension: string;
  totalCalls: number;
};

export type TimeSeriesCallMetric = {
  periodStart: Date;
  totalCalls: number;
  answeredCalls: number;
  completedCalls: number;
  failedCalls: number;
};

export type AnalyticsDimensionQuery = {
  from: Date;
  to: Date;
  agentId?: string;
  deploymentId?: string;
  provider?: string;
  language?: string;
  voice?: string;
};
