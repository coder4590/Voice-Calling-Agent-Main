import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { AgentDeployment } from "../../control-plane/agents/deployment-service";
import type { RuntimeContract } from "../contracts/types";
import type { RuntimeAgent } from "./adapter";

export function deploymentToRuntimeAgent(
  deployment: AgentDeployment,
  contract: RuntimeContract
): RuntimeAgent {
  if (deployment.status !== "active") {
    throw new Error(
      `Cannot adapt non-active deployment: ${deployment.id}`
    );
  }

  if (deployment.id !== contract.deploymentId) {
    throw new Error(
      "Deployment/runtime contract identity mismatch: deployment"
    );
  }

  if (
    deployment.organizationId !==
    contract.organizationId
  ) {
    throw new Error(
      "Deployment/runtime contract identity mismatch: organization"
    );
  }

  if (
    deployment.agentId !==
    contract.agentId
  ) {
    throw new Error(
      "Deployment/runtime contract identity mismatch: agent"
    );
  }

  if (
    deployment.revisionId !==
    contract.revisionId
  ) {
    throw new Error(
      "Deployment/runtime contract identity mismatch: revision"
    );
  }

  if (
    deployment.agentTypeKey !==
      contract.agentTypeKey ||
    deployment.agentTypeVersion !==
      contract.agentTypeVersion
  ) {
    throw new Error(
      "Deployment/runtime contract agent type mismatch"
    );
  }

  if (
    deployment.provider !==
    contract.provider
  ) {
    throw new Error(
      "Deployment/runtime contract provider mismatch"
    );
  }

  if (
    deployment.runtimeProfile !==
    contract.runtimeProfile
  ) {
    throw new Error(
      "Deployment/runtime contract runtime profile mismatch"
    );
  }

  const businessName =
    contract.configuration.business_name;

  const language =
    contract.configuration.language;

  const voice =
    contract.configuration.voice;

  const rawBusinessDescription =
    contract.configuration.business_description;

  if (
    typeof businessName !== "string" ||
    !businessName.trim()
  ) {
    throw new Error(
      "Runtime deployment configuration is missing business_name"
    );
  }

  if (
    typeof language !== "string" ||
    !language.trim()
  ) {
    throw new Error(
      "Runtime deployment configuration is missing language"
    );
  }

  if (
    typeof voice !== "string" ||
    !voice.trim()
  ) {
    throw new Error(
      "Runtime deployment configuration is missing voice"
    );
  }

  let businessDescription:
    | string
    | undefined;

  if (
    rawBusinessDescription !== undefined
  ) {
    if (
      typeof rawBusinessDescription !==
      "string"
    ) {
      throw new Error(
        "Runtime deployment configuration has invalid business_description"
      );
    }

    businessDescription =
      rawBusinessDescription;
  }

  const runtimeAgent: RuntimeAgent = {
    id: deployment.id,

    organizationId:
      deployment.organizationId,

    agentTypeKey:
      deployment.agentTypeKey,

    agentTypeVersion:
      deployment.agentTypeVersion,

    name: deployment.agentName,

    voiceName: voice,

    language,

    businessName,

    status: "active",

    capabilities:
      deployment.capabilities as AgentCapability[],
  };

  if (
    businessDescription !== undefined
  ) {
    runtimeAgent.businessDescription =
      businessDescription;
  }

  return runtimeAgent;
}