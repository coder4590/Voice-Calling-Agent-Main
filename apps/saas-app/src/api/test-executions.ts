import { apiFetch } from "./client";

export type TestExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed";

export type TestExecution = {
  id: string;
  organizationId: string;
  agentId: string;
  revisionId: string;
  provider: string;
  runtimeProfile: string;
  status: TestExecutionStatus;
  createdBy: string | null;
  createdAt: string;
  metadata: Record<string, unknown>;
};

export async function createTestExecution(
  agentId: string,
  revisionId: string,
  provider: string,
  metadata?: Record<string, unknown>,
): Promise<TestExecution> {
  const result = await apiFetch<{ execution: TestExecution }>(
    `/api/agents/${encodeURIComponent(agentId)}/test-executions`,
    {
      method: "POST",
      body: JSON.stringify({ revisionId, provider, metadata }),
    },
  );
  return result.execution;
}

export async function listTestExecutions(
  agentId: string,
): Promise<TestExecution[]> {
  const result = await apiFetch<{ executions: TestExecution[] }>(
    `/api/agents/${encodeURIComponent(agentId)}/test-executions`,
  );
  return result.executions;
}
