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

  createdAt: Date;
  updatedAt: Date;
};