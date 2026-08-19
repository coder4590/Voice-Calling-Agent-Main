export type OperationalEventLevel =
  | "debug"
  | "info"
  | "warn"
  | "error";

export type OperationalEvent = {
  id: string;

  organizationId: string | null;

  agentId: string | null;
  revisionId: string | null;
  deploymentId: string | null;
  callId: string | null;

  correlationId: string;

  level: OperationalEventLevel;

  eventType: string;
  message: string;

  metadata: Record<string, unknown>;

  createdAt: Date;
};
