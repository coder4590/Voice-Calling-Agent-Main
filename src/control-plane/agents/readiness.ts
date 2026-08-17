import {
  findAgentType,
} from "../agent-types/service";
import {
  validateAgentConfiguration,
} from "../agent-types/validation";
import type { Agent } from "./types";

export type AgentReadinessIssue = {
  code:
    | "AGENT_TYPE_NOT_FOUND"
    | "AGENT_TYPE_NOT_ACTIVE"
    | "INVALID_CONFIGURATION"
    | "RUNTIME_PROFILE_MISSING"
    | "CAPABILITIES_MISSING";

  message: string;
};

export type AgentReadinessResult = {
  ready: boolean;
  issues: AgentReadinessIssue[];
};

export function checkAgentReadiness(
  agent: Agent
): AgentReadinessResult {
  const issues: AgentReadinessIssue[] = [];

  const agentType = findAgentType(
    agent.agentTypeKey,
    agent.agentTypeVersion
  );

  if (!agentType) {
    issues.push({
      code: "AGENT_TYPE_NOT_FOUND",
      message:
        `Unknown agent type: ${agent.agentTypeKey}:v${agent.agentTypeVersion}`,
    });

    return {
      ready: false,
      issues,
    };
  }

  if (agentType.status !== "active") {
    issues.push({
      code: "AGENT_TYPE_NOT_ACTIVE",
      message:
        `Agent type is not active: ${agentType.key}:v${agentType.version}`,
    });
  }

  try {
    validateAgentConfiguration(
      agentType,
      agent.configuration
    );
  } catch (error) {
    issues.push({
      code: "INVALID_CONFIGURATION",
      message:
        error instanceof Error
          ? error.message
          : "Agent configuration is invalid",
    });
  }

  if (
    typeof agentType.runtimeProfile !== "string" ||
    !agentType.runtimeProfile.trim()
  ) {
    issues.push({
      code: "RUNTIME_PROFILE_MISSING",
      message:
        `Runtime profile is missing for agent type: ${agentType.key}:v${agentType.version}`,
    });
  }

  if (
    !Array.isArray(agentType.capabilities) ||
    agentType.capabilities.length === 0
  ) {
    issues.push({
      code: "CAPABILITIES_MISSING",
      message:
        `Agent type has no runtime capabilities: ${agentType.key}:v${agentType.version}`,
    });
  }

  return {
    ready: issues.length === 0,
    issues,
  };
}