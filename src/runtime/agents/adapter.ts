import type { Agent } from "../../control-plane/agents/types";
import type { AgentCapability } from "../../control-plane/agent-types/types";
import { findAgentType } from "../../control-plane/agent-types/service";
export type RuntimeAgent = {
  id: string;
  organizationId: string;
  revisionId: string;
  deploymentId: string;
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

  status: Agent["status"];
  capabilities: AgentCapability[];

  knowledge: {
    knowledgeBaseId: string | null;
  };
};

export function toRuntimeAgent(agent: Agent): RuntimeAgent {
  const agentType = findAgentType(
    agent.agentTypeKey,
    agent.agentTypeVersion
  );

  if (!agentType) {
    throw new Error(
      `Unknown agent type: ${agent.agentTypeKey}:v${agent.agentTypeVersion}`
    );
  }

  if (agent.status === "archived") {
    throw new Error(`Agent is archived: ${agent.id}`);
  }

  if (agent.status === "paused") {
    throw new Error(`Agent is paused: ${agent.id}`);
  }

  if (agent.status !== "active") {
    throw new Error(`Agent is not active: ${agent.id}`);
  }

  const configuration = agent.configuration;

  const businessName = configuration.business_name;
  const language = configuration.language;
  const voice = configuration.voice;

  if (typeof businessName !== "string" || !businessName.trim()) {
    throw new Error(
      "Invalid runtime configuration: business_name is required"
    );
  }

  if (typeof language !== "string" || !language.trim()) {
    throw new Error(
      "Invalid runtime configuration: language is required"
    );
  }

  if (typeof voice !== "string" || !voice.trim()) {
    throw new Error(
      "Invalid runtime configuration: voice is required"
    );
  }

  let businessDescription: string | undefined;

  const rawBusinessDescription =
    configuration.business_description;

  if (rawBusinessDescription !== undefined) {
    if (typeof rawBusinessDescription !== "string") {
      throw new Error(
        "Invalid runtime configuration: business_description must be a string"
      );
    }

    businessDescription = rawBusinessDescription;
  }

  const runtimeAgent: RuntimeAgent = {
    id: agent.id,
    organizationId: agent.organizationId,
    revisionId: "",
    deploymentId: "",
    agentTypeKey: agentType.key,
    agentTypeVersion: agentType.version,

    name: agent.name,
    voiceName: voice,
    language,

    businessName,
    status: agent.status,
    capabilities: [...agentType.capabilities],

    knowledge: {
      knowledgeBaseId:
        typeof configuration.knowledgeBaseId === "string"
          ? configuration.knowledgeBaseId
          : null,
    },
  };

  if (businessDescription !== undefined) {
    runtimeAgent.businessDescription = businessDescription;
  }

  return runtimeAgent;
}