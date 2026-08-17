import {
  getTestExecution,
} from "./test-execution-service";
import {
  getAgentRevisionById,
} from "./revision-service";

import {
  resolveLanguageProfile,
} from "../../runtime/language/gateway";

import {
  resolveProviderLanguage,
  type ResolvedProviderLanguage,
} from "../../runtime/providers/language-resolver";

export async function resolveVoicePreviewRuntime(
  organizationId: string,
  testExecutionId: string
): Promise<ResolvedProviderLanguage> {
  const execution =
    await getTestExecution(
      organizationId,
      testExecutionId
    );

  if (!execution) {
    throw new Error(
      `Test execution not found: ${testExecutionId}`
    );
  }

  if (
    execution.metadata?.purpose !==
    "voice_preview"
  ) {
    throw new Error(
      `Test execution is not a voice preview: ${testExecutionId}`
    );
  }

  if (
    execution.status !== "pending" &&
    execution.status !== "running"
  ) {
    throw new Error(
      `Voice preview cannot be started from status: ${execution.status}`
    );
  }

  const revision =
    await getAgentRevisionById(
      organizationId,
      execution.agentId,
      execution.revisionId
    );

  if (!revision) {
    throw new Error(
      `Revision not found: ${execution.revisionId}`
    );
  }

  if (!revision.voiceProfile) {
    throw new Error(
      `Voice preview revision has no voice profile snapshot: ${revision.id}`
    );
  }

  const languageProfile =
    resolveLanguageProfile({
      language:
        revision.voiceProfile.language as never,
      locale:
        revision.voiceProfile.locale as never,
      dialect:
        revision.voiceProfile.dialect as never,
      script:
        revision.voiceProfile.script as never,
      normalization:
        revision.voiceProfile.normalization as never,
    });

  return resolveProviderLanguage(
    execution.provider,
    languageProfile
  );
}
