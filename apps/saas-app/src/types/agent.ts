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


export type AgentIdeStepState =
  | "complete"
  | "action_required"
  | "locked";

export type AgentIdeStep = {
  key:
    | "behavior"
    | "voice"
    | "knowledge"
    | "tools"
    | "channels"
    | "testing"
    | "deployment";
  label: string;
  description: string;
  route: string;
  state: AgentIdeStepState;
  reason: string | null;
};

export type AgentIdeState = {
  agentId: string;
  readiness: AgentReadiness;

  revision: {
    id: string | null;
    number: number | null;
  };

  testing: {
    status:
      | "not_tested"
      | "pending"
      | "running"
      | "passed"
      | "failed"
      | "stale";
    executionId: string | null;
    revisionId: string | null;
  };

  deployment: {
    status:
      | "not_deployed"
      | "deploying"
      | "live"
      | "failed"
      | "stale";
    deploymentId: string | null;
    revisionId: string | null;
  };

  steps: AgentIdeStep[];

  nextAction: {
    key: AgentIdeStep["key"];
    label: string;
    route: string;
    reason: string;
  };
};
