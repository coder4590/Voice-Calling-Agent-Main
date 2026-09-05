import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { DeploymentEnvironment } from "../../control-plane/agents/deployment-service";
import {
  RUNTIME_CONTRACT_VERSION,
  type RuntimeContract,
} from "./types";
import type {
  ResolvedLanguageProfile,
} from "../language/types";
import type { RuntimeProviderKey } from "../providers/types";

export type RuntimeContractInput = {

  deploymentId: string;
  organizationId: string;
  agentId: string;
  revisionId: string;

  agentTypeKey: string;
  agentTypeVersion: number;

  environment: DeploymentEnvironment;

  provider: string;
  runtimeProfile: string;

  languageProfile: ResolvedLanguageProfile;

  configuration: Record<string, unknown>;
  capabilities: AgentCapability[];

  knowledge?: {
    knowledgeBaseId: string | null;
  };
};

export function buildRuntimeContract(
  input: RuntimeContractInput
): RuntimeContract {
  if (!isRuntimeProviderKey(input.provider)) {
    throw new Error(
      `Unsupported runtime provider: ${input.provider}`
    );
  }

  return {
    contractVersion: RUNTIME_CONTRACT_VERSION,

    deploymentId: input.deploymentId,
    organizationId: input.organizationId,
    agentId: input.agentId,
    revisionId: input.revisionId,

    agentTypeKey: input.agentTypeKey,
    agentTypeVersion: input.agentTypeVersion,

    environment: input.environment,

    provider: input.provider,
    runtimeProfile: input.runtimeProfile,

    languageProfile: {
      ...input.languageProfile,
    },

    configuration: {
      ...input.configuration,
    },

    capabilities: [...input.capabilities],

    knowledge: {
      knowledgeBaseId:
        input.knowledge?.knowledgeBaseId ?? null,
    },
  };
}

function isRuntimeProviderKey(
  provider: string
): provider is RuntimeProviderKey {
  return provider === "gemini" || provider === "devetroon";
}