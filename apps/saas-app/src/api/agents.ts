import { apiFetch } from "./client";
import type {
  AgentIdeState,
  Agent,
  AgentReadiness,
  AgentRevision,
  CreateAgentInput,
  UpdateAgentInput,
  UpdateAgentResult,
} from "@/types/agent";

export async function listAgents(): Promise<Agent[]> {
  const result = await apiFetch<{ agents: Agent[] }>("/api/agents");
  return result.agents;
}

export async function getAgent(agentId: string): Promise<Agent> {
  const result = await apiFetch<{ agent: Agent }>(
    `/api/agents/${encodeURIComponent(agentId)}`,
  );
  return result.agent;
}

export async function createAgent(
  input: CreateAgentInput,
): Promise<Agent> {
  const result = await apiFetch<{ agent: Agent }>("/api/agents", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.agent;
}

export async function updateAgent(
  agentId: string,
  input: UpdateAgentInput,
): Promise<UpdateAgentResult> {
  const result = await apiFetch<UpdateAgentResult>(
    `/api/agents/${encodeURIComponent(agentId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );

  return result;
}

export async function listAgentRevisions(
  agentId: string,
): Promise<AgentRevision[]> {
  const result = await apiFetch<{ revisions: AgentRevision[] }>(
    `/api/agents/${encodeURIComponent(agentId)}/revisions`,
  );
  return result.revisions;
}

export async function getAgentReadiness(
  agentId: string,
): Promise<AgentReadiness> {
  const result = await apiFetch<{ readiness: AgentReadiness }>(
    `/api/agents/${encodeURIComponent(agentId)}/readiness`,
  );
  return result.readiness;
}


export async function getAgentIdeState(
  agentId: string,
): Promise<AgentIdeState> {
  const result = await apiFetch<{ state: AgentIdeState }>(
    `/api/agents/${encodeURIComponent(agentId)}/ide-state`,
  );

  return result.state;
}
