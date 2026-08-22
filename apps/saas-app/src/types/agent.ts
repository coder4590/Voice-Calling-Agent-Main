export type AgentStatus = "draft" | "active" | "paused" | "archived";

export type Agent = {
  id: string;
  organizationId: string;
  agentTypeKey: string;
  agentTypeVersion: number;
  name: string;
  description: string | null;
  status: AgentStatus;
  configuration: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type AgentRevision = {
  id: string;
  agentId: string;
  revisionNumber: number;
  configuration?: Record<string, unknown>;
  createdAt: string;
  createdBy?: string | null;
};

export type AgentReadinessIssue = {
  code:
    | "AGENT_TYPE_NOT_FOUND"
    | "AGENT_TYPE_NOT_ACTIVE"
    | "INVALID_CONFIGURATION"
    | "RUNTIME_PROFILE_MISSING"
    | "CAPABILITIES_MISSING";
  message: string;
};

export type AgentReadiness = {
  ready: boolean;
  issues: AgentReadinessIssue[];
};

export type CreateAgentInput = {
  agentTypeKey: string;
  agentTypeVersion: number;
  name: string;
  description?: string;
  configuration?: Record<string, unknown>;
};

export type UpdateAgentInput = {
  name?: string;
  description?: string | null;
  configuration?: Record<string, unknown>;
  status?: AgentStatus;
};

export type UpdateAgentResult = {
  agent: Agent;
  revision?: AgentRevision;
};
