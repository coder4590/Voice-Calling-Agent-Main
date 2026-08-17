import {
  createTestExecution,
  type TestExecution,
} from "./test-execution-service";
import type { RuntimeProviderKey } from "../../runtime/providers/types";

export async function createVoicePreview(
  organizationId: string,
  agentId: string,
  revisionId: string,
  provider: RuntimeProviderKey,
  createdBy?: string | null
): Promise<TestExecution> {
  return createTestExecution(
    organizationId,
    agentId,
    revisionId,
    provider,
    createdBy ?? null,
    {
      purpose: "voice_preview",
    }
  );
}
