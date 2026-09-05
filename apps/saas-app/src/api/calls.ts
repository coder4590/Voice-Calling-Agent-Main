import { apiFetch } from "./client";

export type CallStatus =
  | "active"
  | "completed"
  | "failed";

export type CallDirection =
  | "inbound"
  | "outbound";

export type Call = {
  id: string;
  organizationId: string;
  agentId: string;
  revisionId: string;
  deploymentId: string;
  provider: string;
  direction: CallDirection;
  callerNumber: string | null;
  destinationNumber: string | null;
  status: CallStatus;
  startedAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CallsResponse = {
  calls: Call[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type CallFilters = {
  page?: number;
  limit?: number;
  status?: CallStatus;
  direction?: CallDirection;
  provider?: string;
  agentId?: string;
  revisionId?: string;
  deploymentId?: string;
};

export async function listCalls(
  filters: CallFilters = {},
): Promise<CallsResponse> {
  const params = new URLSearchParams();

  if (filters.page !== undefined) {
    params.set("page", String(filters.page));
  }

  if (filters.limit !== undefined) {
    params.set("limit", String(filters.limit));
  }

  if (filters.status) {
    params.set("status", filters.status);
  }

  if (filters.direction) {
    params.set("direction", filters.direction);
  }

  if (filters.provider) {
    params.set("provider", filters.provider);
  }

  if (filters.agentId) {
    params.set("agentId", filters.agentId);
  }

  if (filters.revisionId) {
    params.set("revisionId", filters.revisionId);
  }

  if (filters.deploymentId) {
    params.set("deploymentId", filters.deploymentId);
  }

  const query = params.toString();

  return apiFetch<CallsResponse>(
    `/api/calls${query ? `?${query}` : ""}`,
  );
}

export type CallOutcome = {
  id?: string;
  callId?: string;
  outcomeKey?: string;
  outcomeCategory?: string;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export async function getCallOutcome(
  callId: string,
): Promise<CallOutcome | null> {
  try {
    const result =
      await apiFetch<{ outcome: CallOutcome }>(
        `/api/calls/${encodeURIComponent(callId)}/outcome`,
      );

    return result.outcome ?? null;
  } catch (cause) {
    if (
      cause instanceof Error &&
      /not found/i.test(cause.message)
    ) {
      return null;
    }

    throw cause;
  }
}

export async function getCall(callId: string): Promise<Call> {
  const result = await apiFetch<{ call: Call }>(
    `/api/calls/${encodeURIComponent(callId)}`,
  );

  return result.call;
}

export async function getCallRecordingUrl(
  callId: string,
): Promise<string> {
  return `/api/calls/${encodeURIComponent(callId)}/recording`;
}

export async function getCallTranscript(
  callId: string,
): Promise<unknown> {
  const result = await apiFetch<{ transcript: unknown }>(
    `/api/calls/${encodeURIComponent(callId)}/transcript`,
  );

  return result.transcript;
}
