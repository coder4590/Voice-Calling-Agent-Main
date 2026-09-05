import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { DeploymentEnvironment } from "../../control-plane/agents/deployment-service";
import type { RuntimeProviderKey } from "../providers/types";
import type {
  ResolvedLanguageProfile,
} from "../language/types";
export const RUNTIME_CONTRACT_VERSION = 1 as const;
import {
  validateLanguageProfile,
} from "../../control-plane/language/validation";
export const SUPPORTED_RUNTIME_CONTRACT_VERSIONS =
  [RUNTIME_CONTRACT_VERSION] as const;

export type RuntimeContractVersion =
  (typeof SUPPORTED_RUNTIME_CONTRACT_VERSIONS)[number];

export function isRuntimeContractVersionCompatible(
  version: number
): boolean {
  return (
    Number.isInteger(version) &&
    SUPPORTED_RUNTIME_CONTRACT_VERSIONS.includes(
      version as RuntimeContractVersion
    )
  );
}

export type RuntimeContract = {
  contractVersion: RuntimeContractVersion;
  languageProfile: ResolvedLanguageProfile;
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

  knowledge: {
    knowledgeBaseId: string | null;
  };
};

export function isRuntimeContract(
  value: unknown
): value is RuntimeContract {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const contract = value as Record<string, unknown>;
    try {
    validateLanguageProfile(
      contract.languageProfile as any
    );
  } catch {
    return false;
  }

  return (
    SUPPORTED_RUNTIME_CONTRACT_VERSIONS.includes(
      contract.contractVersion as RuntimeContractVersion
    ) &&
    typeof contract.deploymentId === "string" &&
    contract.deploymentId.trim() !== "" &&
    typeof contract.organizationId === "string" &&
    contract.organizationId.trim() !== "" &&
    typeof contract.agentId === "string" &&
    contract.agentId.trim() !== "" &&
    typeof contract.revisionId === "string" &&
    contract.revisionId.trim() !== "" &&
    typeof contract.agentTypeKey === "string" &&
    contract.agentTypeKey.trim() !== "" &&
    typeof contract.agentTypeVersion === "number" &&
    Number.isInteger(contract.agentTypeVersion) &&
    contract.agentTypeVersion > 0 &&
    typeof contract.environment === "string" &&
    contract.environment.trim() !== "" &&
    typeof contract.provider === "string" &&
    contract.provider.trim() !== "" &&
    typeof contract.runtimeProfile === "string" &&
    contract.runtimeProfile.trim() !== "" &&
    !!contract.configuration &&
    typeof contract.configuration === "object" &&
    !Array.isArray(contract.configuration) &&
    Array.isArray(contract.capabilities) &&
    !!contract.knowledge &&
    typeof contract.knowledge === "object" &&
    !Array.isArray(contract.knowledge) &&
    (
      (contract.knowledge as Record<string, unknown>).knowledgeBaseId === null ||
      typeof (contract.knowledge as Record<string, unknown>).knowledgeBaseId === "string"
    )
  );
}
