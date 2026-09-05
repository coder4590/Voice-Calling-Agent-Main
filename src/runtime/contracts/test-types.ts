import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { DeploymentEnvironment } from "../../control-plane/agents/deployment-service";
import type { RuntimeProviderKey } from "../providers/types";
import {
  RUNTIME_CONTRACT_VERSION,
  type RuntimeContractVersion,
} from "./types";
export type TestRuntimeContract = {
  contractVersion: RuntimeContractVersion;

  testExecutionId: string;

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

export function isTestRuntimeContract(
  value: unknown
): value is TestRuntimeContract {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return false;
  }

  const contract =
    value as Record<string, unknown>;

  return (
    contract.contractVersion ===
      RUNTIME_CONTRACT_VERSION &&
    typeof contract.testExecutionId ===
      "string" &&
    contract.testExecutionId.trim() !== "" &&
    typeof contract.organizationId ===
      "string" &&
    contract.organizationId.trim() !== "" &&
    typeof contract.agentId ===
      "string" &&
    contract.agentId.trim() !== "" &&
    typeof contract.revisionId ===
      "string" &&
    contract.revisionId.trim() !== "" &&
    typeof contract.agentTypeKey ===
      "string" &&
    contract.agentTypeKey.trim() !== "" &&
    typeof contract.agentTypeVersion ===
      "number" &&
    Number.isInteger(
      contract.agentTypeVersion
    ) &&
    contract.agentTypeVersion > 0 &&
    typeof contract.environment ===
      "string" &&
    contract.environment.trim() !== "" &&
    typeof contract.provider ===
      "string" &&
    contract.provider.trim() !== "" &&
    typeof contract.runtimeProfile ===
      "string" &&
    contract.runtimeProfile.trim() !== "" &&
    !!contract.configuration &&
    typeof contract.configuration ===
      "object" &&
    !Array.isArray(
      contract.configuration
    ) &&
    Array.isArray(
      contract.capabilities
    ) &&
    !!contract.knowledge &&
    typeof contract.knowledge === "object" &&
    !Array.isArray(contract.knowledge) &&
    (
      (contract.knowledge as Record<string, unknown>).knowledgeBaseId === null ||
      typeof (contract.knowledge as Record<string, unknown>).knowledgeBaseId === "string"
    )
  );
}
