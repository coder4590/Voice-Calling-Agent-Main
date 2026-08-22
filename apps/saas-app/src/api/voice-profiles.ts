import { apiFetch } from "./client";

export type VoiceProfile = {
  id: string;
  organizationId: string;
  name: string;
  language: string;
  dialect: string | null;
  voice: string;
  style: string | null;
  speed: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateVoiceProfileInput = {
  name: string;
  language: string;
  dialect?: string | null;
  voice: string;
  style?: string | null;
  speed?: number;
};

export type VoicePreviewExecution = {
  id?: string;
  status?: string;
  [key: string]: unknown;
};

export async function listVoiceProfiles(
  agentId: string,
): Promise<VoiceProfile[]> {
  const result = await apiFetch<{ voiceProfiles: VoiceProfile[] }>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-profiles`,
  );
  return result.voiceProfiles;
}

export async function createVoiceProfile(
  agentId: string,
  input: CreateVoiceProfileInput,
): Promise<VoiceProfile> {
  const result = await apiFetch<{ voiceProfile: VoiceProfile }>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-profiles`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return result.voiceProfile;
}

export async function createVoicePreview(
  agentId: string,
  revisionId: string,
  provider: string,
): Promise<VoicePreviewExecution> {
  const result = await apiFetch<{ execution: VoicePreviewExecution }>(
    `/api/agents/${encodeURIComponent(agentId)}/voice-preview`,
    {
      method: "POST",
      body: JSON.stringify({ revisionId, provider }),
    },
  );
  return result.execution;
}
