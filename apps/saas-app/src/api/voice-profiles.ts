import { apiFetch } from "./client";

export type VoiceProfile = {
  id: string;
  organizationId: string;
  name: string;
  language: string;
  locale: string;
  dialect: string;
  script: string;
  normalization: string;
  voice: string;
  style: string | null;
  speed: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type VoiceProfileInput = {
  name: string;
  language: string;
  locale: string;
  dialect: string;
  script: string;
  normalization?: string;
  voice: string;
  style?: string | null;
  speed?: number;
};

export type VoicePreviewExecution = {
  id?: string;
  status?: string;
  [key: string]: unknown;
};

export type VoiceProfileMutationResult = {
  voiceProfile: VoiceProfile;
  revision?: {
    id: string;
    revisionNumber: number;
  };
};

export async function listVoiceProfiles(
  agentId: string,
): Promise<VoiceProfile[]> {
  const result = await apiFetch<{
    voiceProfiles: VoiceProfile[];
  }>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-profiles`,
  );

  return result.voiceProfiles;
}

export async function createVoiceProfile(
  agentId: string,
  input: VoiceProfileInput,
): Promise<VoiceProfileMutationResult> {
  return apiFetch<VoiceProfileMutationResult>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-profiles`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function updateVoiceProfile(
  agentId: string,
  voiceProfileId: string,
  input: Partial<VoiceProfileInput>,
): Promise<VoiceProfileMutationResult> {
  return apiFetch<VoiceProfileMutationResult>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-profiles/${encodeURIComponent(voiceProfileId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export async function createVoicePreview(
  agentId: string,
  revisionId: string,
  provider: string,
): Promise<VoicePreviewExecution> {
  const result = await apiFetch<{
    execution: VoicePreviewExecution;
  }>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-preview`,
    {
      method: "POST",
      body: JSON.stringify({
        revisionId,
        provider,
      }),
    },
  );

  return result.execution;
}
