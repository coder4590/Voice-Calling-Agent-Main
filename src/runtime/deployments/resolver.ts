import {
  getAgentDeployment,
} from "../../control-plane/agents/deployment-service";
import {
  getAgentRevisionById,
} from "../../control-plane/agents/revision-service";
import {
  validateAgentDeployment,
} from "../../control-plane/agents/deployment-validation";
import {
  buildRuntimeContract,
} from "../contracts/builder";
import {
  resolveLanguageProfile,
} from "../language/gateway";
import type {
  RuntimeContract,
} from "../contracts/types";

export async function resolveRuntimeDeployment(
  organizationId: string,
  deploymentId: string
): Promise<RuntimeContract> {
  const deployment =
    await getAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!deployment) {
    throw new Error(
      `Deployment not found: ${deploymentId}`
    );
  }

  if (
    deployment.organizationId !==
    organizationId
  ) {
    throw new Error(
      `Deployment organization mismatch: ${deploymentId}`
    );
  }

  if (deployment.status !== "active") {
    throw new Error(
      `Deployment is not active: ${deployment.id}`
    );
  }

  const validation =
    await validateAgentDeployment(
      organizationId,
      deploymentId
    );

  if (!validation.ready) {
    throw new Error(
      `Deployment is not runtime-ready: ${validation.issues
        .map((issue) => issue.code)
        .join(", ")}`
    );
  }

  const revision =
    await getAgentRevisionById(
      organizationId,
      deployment.agentId,
      deployment.revisionId
    );

  if (!revision) {
    throw new Error(
      `Deployment revision not found: ${deployment.revisionId}`
    );
  }

  if (!revision.voiceProfile) {
    throw new Error(
      `Deployment revision has no voice profile snapshot: ${revision.id}`
    );
  }

  const languageProfile =
    resolveLanguageProfile({
      language:
        revision.voiceProfile
          .language as never,
      locale:
        revision.voiceProfile
          .locale as never,
      dialect:
        revision.voiceProfile
          .dialect as never,
      script:
        revision.voiceProfile
          .script as never,
      normalization:
        revision.voiceProfile
          .normalization as never,
    });

  return buildRuntimeContract({
    deploymentId: deployment.id,
    organizationId:
      deployment.organizationId,
    agentId: deployment.agentId,
    revisionId: deployment.revisionId,

    agentTypeKey:
      deployment.agentTypeKey,
    agentTypeVersion:
      deployment.agentTypeVersion,

    provider: deployment.provider,
    runtimeProfile:
      deployment.runtimeProfile,
    environment: deployment.environment,

    languageProfile,

    configuration: {
      ...deployment.configuration,
    },

    capabilities: [
      ...deployment.capabilities,
    ],

    knowledge: {
      knowledgeBaseId:
        typeof deployment.configuration?.knowledgeBaseId === "string"
          ? deployment.configuration.knowledgeBaseId
          : null,
    },
  });
}