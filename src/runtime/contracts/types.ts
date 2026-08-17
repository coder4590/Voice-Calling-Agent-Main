import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { DeploymentEnvironment } from "../../control-plane/agents/deployment-service";
import type { RuntimeProviderKey } from "../providers/types";

export const RUNTIME_CONTRACT_VERSION = 1 as const;

export type RuntimeContract = {
  contractVersion: typeof RUNTIME_CONTRACT_VERSION;

  deploymentId: string;
  organizationId: string;
  agentId: string;
  revisionId: string;

  agentTypeKey: string;
  agentTypeVersion: number;

  environment: DeploymentEnvironment;

  provider: RuntimeProviderKey;
  runtimeProfile: string;

  configuration: Record<string, unknown>;
  capabilities: AgentCapability[];
};