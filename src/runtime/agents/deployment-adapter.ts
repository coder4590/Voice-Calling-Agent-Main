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

  if (
    deployment.capabilities.length !==
    contract.capabilities.length ||
    deployment.capabilities.some(
      (capability) =>
        !contract.capabilities.includes(
          capability as AgentCapability
        )
    ) ||
    contract.capabilities.some(
      (capability) =>
        !deployment.capabilities.includes(
          capability
        )
    )
  ) {
    throw new Error(
      "Deployment/runtime contract capability mismatch"
    );
  }

  const businessName =
    contract.configuration.business_name;

  const languageProfile =
    contract.languageProfile;

  const voice =
    contract.configuration.voice;

  const optionalConfiguration = {
    businessDescription:
      contract.configuration.business_description,
    businessTagline:
      contract.configuration.business_tagline,
    businessAlias:
      contract.configuration.business_alias,
    behaviorTone:
      contract.configuration.behavior_tone,
    behaviorResponseLength:
      contract.configuration.behavior_response_length,
    behaviorConfirmationStyle:
      contract.configuration.behavior_confirmation_style,
    greetingText:
      contract.configuration.greeting_text,
  };

  if (
    typeof businessName !== "string" ||
    !businessName.trim()
  ) {
    throw new Error(
      "Runtime deployment configuration is missing business_name"
    );
  }

  if (
    !languageProfile ||
    typeof languageProfile.language !== "string" ||
    !languageProfile.language.trim()
  ) {
    throw new Error(
      "Runtime contract language profile is missing language"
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

  for (
    const [field, value] of Object.entries(
      optionalConfiguration
    )
  ) {
    if (
      value !== undefined &&
      value !== null &&
      typeof value !== "string"
    ) {
      throw new Error(
        `Runtime deployment configuration has invalid ${field}`
      );
    }
  }

  const runtimeAgent: RuntimeAgent = {
    id: deployment.id,

    organizationId:
      deployment.organizationId,

      revisionId:
        deployment.revisionId,

      deploymentId:
        deployment.id,

    agentTypeKey:
      deployment.agentTypeKey,

    agentTypeVersion:
      deployment.agentTypeVersion,

    name: deployment.agentName,

    voiceName: voice.trim(),

      language:
  typeof contract.configuration.language === "string"
    ? contract.configuration.language.trim()
    : "roman_urdu",

        businessName: businessName.trim(),

    status: "active",

    capabilities: [
      ...contract.capabilities,
    ],

    knowledge: {
      knowledgeBaseId:
        contract.knowledge.knowledgeBaseId,
    },
  };

  const runtimeFieldMappings = [
    ["businessDescription", "businessDescription"],
    ["businessTagline", "businessTagline"],
    ["businessAlias", "businessAlias"],
    ["behaviorTone", "behaviorTone"],
    ["behaviorResponseLength", "behaviorResponseLength"],
    ["behaviorConfirmationStyle", "behaviorConfirmationStyle"],
    ["greetingText", "greetingText"],
  ] as const;

  for (
    const [sourceKey, runtimeKey] of runtimeFieldMappings
  ) {
    const value =
      optionalConfiguration[sourceKey];

    if (
      typeof value === "string" &&
      value.trim() !== ""
    ) {
      (runtimeAgent as Record<string, unknown>)[
        runtimeKey
      ] = value.trim();
    }
  }

  return runtimeAgent;
}
