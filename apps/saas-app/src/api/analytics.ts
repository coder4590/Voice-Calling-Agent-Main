import { apiFetch } from "./client";

export type AnalyticsResponse = {
  period: {
    from: string;
    to: string;
  };

  callVolume: {
    totalCalls: number;
    inboundCalls: number;
    outboundCalls: number;
  };

  answerRate: {
    totalCalls: number;
    answeredCalls: number;
    answerRate: number | null;
  };

  completionRate: {
    totalCalls: number;
    completedCalls: number;
    completionRate: number | null;
  };

  failureRate: {
    totalCalls: number;
    failedCalls: number;
    failureRate: number | null;
  };

  averageCallDuration: {
    eligibleCalls: number;
    totalDurationSeconds: number;
    averageDurationSeconds: number | null;
  };

  agentUtilization: Array<{
    agentId: string;
    totalCallSeconds: number;
    utilizationRatio: number;
  }>;

  deploymentHealth: {
    totalDeployments: number;
    healthyDeployments: number;
    degradedDeployments: number;
    unhealthyDeployments: number;
    unknownDeployments: number;
  };

  outcomes: Array<{
    outcomeKey: string;
    outcomeCategory: "generic" | "business";
    totalCalls: number;
  }>;

  languages: Array<{
    dimension: string;
    totalCalls: number;
  }>;

  voices: Array<{
    dimension: string;
    totalCalls: number;
  }>;

  providers: Array<{
    dimension: string;
    totalCalls: number;
  }>;

  timeSeries: Array<{
    periodStart: string;
    totalCalls: number;
    answeredCalls: number;
    completedCalls: number;
    failedCalls: number;
  }>;
};

export async function getAnalytics(
  from: string,
  to: string,
): Promise<AnalyticsResponse> {
  return apiFetch<AnalyticsResponse>(
    `/api/analytics?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
  );
}
