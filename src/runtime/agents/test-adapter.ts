import type { AgentCapability } from "../../control-plane/agent-types/types";
import type { AgentRevision } from "../../control-plane/agents/revision-service";
import type { TestExecution } from "../../control-plane/agents/test-execution-service";
import type { TestRuntimeContract } from "../contracts/test-types";

export type TestRuntimeAgent = {
  id: string;
  organizationId: string;
  revisionId: string;
  testExecutionId: string;

  agentTypeKey: string;
  agentTypeVersion: number;

  name: string;
  voiceName: string;
  language: string;


  businessName: string;
  businessDescription?: string;
  businessTagline?: string;
  businessAlias?: string;

  behaviorTone?: string;
  behaviorResponseLength?: string;
  behaviorConfirmationStyle?: string;

  greetingText?: string;

  status: "active";
  capabilities: AgentCapability[];

  knowledge: {
    knowledgeBaseId: string | null;
  };
};

export function testExecutionToRuntimeAgent(
  execution: TestExecution,
  revision: AgentRevision,
  contract: TestRuntimeContract
): TestRuntimeAgent {
  if (
    execution.id !== contract.testExecutionId
  ) {
    throw new Error(
      "Test execution/runtime contract identity mismatch: execution"
    );
  }

  if (
    execution.organizationId !==
    contract.organizationId
  ) {
    throw new Error(
      "Test execution/runtime contract identity mismatch: organization"
    );
  }

  if (
    execution.agentId !==
    contract.agentId
  ) {
    throw new Error(
      "Test execution/runtime contract identity mismatch: agent"
    );
  }

  if (
    execution.revisionId !==
    contract.revisionId
  ) {
    throw new Error(
      "Test execution/runtime contract identity mismatch: revision"
    );
  }

  if (
    revision.organizationId !==
    contract.organizationId
  ) {
    throw new Error(
      "Test revision/runtime contract organization mismatch"
    );
  }

  if (
    revision.agentId !==
    contract.agentId
  ) {
    throw new Error(
      "Test revision/runtime contract agent mismatch"
    );
  }

  if (
    execution.provider !==
    contract.provider
  ) {
    throw new Error(
      "Test execution/runtime contract provider mismatch"
    );
  }

  if (
    execution.runtimeProfile !==
    contract.runtimeProfile
  ) {
    throw new Error(
      "Test execution/runtime contract runtime profile mismatch"
    );
  }

  const configuration =
    contract.configuration;

  const businessName =
    configuration.business_name;

  const language =
    configuration.language;

  const voice =
    configuration.voice;

  if (
    typeof businessName !== "string" ||
    !businessName.trim()
  ) {
    throw new Error(
      "Invalid test runtime configuration: business_name is required"
    );
  }

  if (
    typeof language !== "string" ||
    !language.trim()
  ) {
    throw new Error(
      "Invalid test runtime configuration: language is required"
    );
  }

  if (
    typeof voice !== "string" ||
    !voice.trim()
  ) {
    throw new Error(
      "Invalid test runtime configuration: voice is required"
    );
  }

  const runtimeAgent: TestRuntimeAgent = {
    id: revision.agentId,
    organizationId:
      revision.organizationId,

    revisionId:
      revision.id,

    testExecutionId:
      execution.id,

    agentTypeKey:
      revision.agentTypeKey,

    agentTypeVersion:
      revision.agentTypeVersion,

    name:
      revision.agentName,

    voiceName:
      voice,

    language,
    businessName,

    status: "active",

    capabilities: [
      ...contract.capabilities,
    ],

    knowledge: {
      knowledgeBaseId:
        contract.knowledge.knowledgeBaseId,
    },
  };

  const optionalConfiguration = {
    businessDescription:
      configuration.business_description,

    businessTagline:
      configuration.business_tagline,

    businessAlias:
      configuration.business_alias,

    behaviorTone:
      configuration.behavior_tone,

    behaviorResponseLength:
      configuration.behavior_response_length,

    behaviorConfirmationStyle:
      configuration.behavior_confirmation_style,

    greetingText:
      configuration.greeting_text,
  };

  for (
    const [key, value]
    of Object.entries(optionalConfiguration)
  ) {
    if (value === undefined) {
      continue;
    }

    if (typeof value !== "string") {
      throw new Error(
        `Invalid test runtime configuration: ${key} must be a string`
      );
    }

    (
      runtimeAgent as Record<
        string,
        unknown
      >
    )[key] = value;
  }

  return runtimeAgent;
}
