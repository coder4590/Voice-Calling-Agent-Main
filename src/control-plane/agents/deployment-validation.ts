import { findAgentType } from "../agent-types/service";
import { validateAgentConfiguration } from "../agent-types/validation";
import {
  findRuntimeProvider,
} from "../../runtime/providers/registry";
import {
  getAgentRevisionById,
} from "./revision-service";
import {
  getAgentDeployment,
  type AgentDeployment,
} from "./deployment-service";
import {
  checkAgentKnowledgeReadiness,
} from "./knowledge-readiness";

export type DeploymentValidationIssue = {
  code:
    | "DEPLOYMENT_NOT_FOUND"
    | "REVISION_NOT_FOUND"
    | "REVISION_AGENT_MISMATCH"
    | "REVISION_ORGANIZATION_MISMATCH"
    | "AGENT_TYPE_NOT_FOUND"
    | "AGENT_TYPE_NOT_ACTIVE"
    | "INVALID_CONFIGURATION"
    | "RUNTIME_PROFILE_MISSING"
    | "CAPABILITIES_MISSING"
    | "PROVIDER_MISSING"
    | "PROVIDER_NOT_FOUND"
    | "PROVIDER_NOT_ACTIVE";

  message: string;
};

export type DeploymentValidationResult = {
  ready: boolean;
  issues: DeploymentValidationIssue[];
};

export async function validateAgentDeployment(
  organizationId: string,
  deploymentId: string
): Promise<DeploymentValidationResult> {
  const issues: DeploymentValidationIssue[] = [];

  const deployment = await getAgentDeployment(
    organizationId,
    deploymentId
  );

  if (!deployment) {
    return {
      ready: false,
      issues: [
        {
          code: "DEPLOYMENT_NOT_FOUND",
          message: `Deployment not found: ${deploymentId}`,
        },
      ],
    };
  }

  const revision = await getAgentRevisionById(
    organizationId,
    deployment.agentId,
    deployment.revisionId
  );

  if (!revision) {
    issues.push({
      code: "REVISION_NOT_FOUND",
      message: `Deployment revision not found: ${deployment.revisionId}`,
    });
  }

  if (
    revision &&
    revision.agentId !== deployment.agentId
  ) {
    issues.push({
      code: "REVISION_AGENT_MISMATCH",
      message:
        "Deployment revision does not belong to the deployment agent",
    });
  }

  if (
    revision &&
    revision.organizationId !== organizationId
  ) {
    issues.push({
      code: "REVISION_ORGANIZATION_MISMATCH",
      message:
        "Deployment revision does not belong to the requested organization",
    });
  }

  if (revision) {
    const agentType = findAgentType(
      revision.agentTypeKey,
      revision.agentTypeVersion
    );

    if (!agentType) {
      issues.push({
        code: "AGENT_TYPE_NOT_FOUND",
        message:
          `Unknown agent type: ${revision.agentTypeKey}:v${revision.agentTypeVersion}`,
      });
    } else {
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
          revision.configuration
        );
      } catch (error) {
        issues.push({
          code: "INVALID_CONFIGURATION",
          message:
            error instanceof Error
              ? error.message
              : "Deployment configuration is invalid",
        });
      }

      if (!agentType.runtimeProfile.trim()) {
        issues.push({
          code: "RUNTIME_PROFILE_MISSING",
          message:
            `Runtime profile is missing for agent type: ${agentType.key}:v${agentType.version}`,
        });
      }

      if (agentType.capabilities.length === 0) {
        issues.push({
          code: "CAPABILITIES_MISSING",
          message:
            `Agent type has no runtime capabilities: ${agentType.key}:v${agentType.version}`,
        });
      }
    }

    const knowledgeReadiness =
      await checkAgentKnowledgeReadiness(
        organizationId,
        {
          id: revision.agentId,
          configuration: revision.configuration,
        },
      );

    if (
      knowledgeReadiness.knowledgeBaseId &&
      !knowledgeReadiness.ready
    ) {
      for (const issue of knowledgeReadiness.issues) {
        issues.push({
          code: "INVALID_CONFIGURATION",
          message: `Knowledge base is not ready: ${issue}`,
        });
      }
    }
  }

  if (!deployment.provider.trim()) {
    issues.push({
      code: "PROVIDER_MISSING",
      message: "Deployment provider is required",
    });
  }
    else {
    const runtimeProvider = findRuntimeProvider(
      deployment.provider
    );

    if (!runtimeProvider) {
      issues.push({
        code: "PROVIDER_NOT_FOUND",
        message:
          `Unknown runtime provider: ${deployment.provider}`,
      });
    } else if (runtimeProvider.status !== "active") {
      issues.push({
        code: "PROVIDER_NOT_ACTIVE",
        message:
          `Runtime provider is not active: ${deployment.provider}`,
      });
    }
  }

  return {
    ready: issues.length === 0,
    issues,
  };
}