import { db } from "../../db/postgres/client";
import { findAgentType } from "../agent-types/service";
import type { AgentCapability } from "../agent-types/types";
import type { Agent } from "./types";
import type { VoiceProfile } from "./voice-profile-service";

export type VoiceProfileSnapshot = {
  id: string;
  name: string;

  language: string;
  locale: string;
  dialect: string;
  script: string;
  normalization: string;

  voice: string;
  style: string | null;
  speed: number;
};

export type AgentRevision = {
  id: string;
  organizationId: string;
  agentId: string;
  revisionNumber: number;

  agentName: string;

  agentTypeKey: string;
  agentTypeVersion: number;

  configuration: Record<string, unknown>;
  capabilities: AgentCapability[];
  runtimeProfile: string;

  voiceProfile: VoiceProfileSnapshot | null;

  createdBy: string | null;
  createdAt: Date;
};

function mapRevision(row: any): AgentRevision {
  return {
    id: row.id,
    organizationId: row.organization_id,
    agentId: row.agent_id,
    revisionNumber: row.revision_number,

    agentName: row.agent_name,

    agentTypeKey: row.agent_type_key,
    agentTypeVersion: row.agent_type_version,

    configuration: row.configuration,
    capabilities: row.capabilities,

    runtimeProfile: row.runtime_profile,

    voiceProfile:
      row.voice_profile &&
      typeof row.voice_profile === "object" &&
      !Array.isArray(row.voice_profile) &&
      Object.keys(row.voice_profile).length > 0
        ? {
            id: row.voice_profile.id,
            name: row.voice_profile.name,
            language: row.voice_profile.language,
            locale: row.voice_profile.locale,
            dialect: row.voice_profile.dialect,
            script: row.voice_profile.script,
            normalization:
              row.voice_profile.normalization,
            voice: row.voice_profile.voice,
            style: row.voice_profile.style ?? null,
            speed: Number(row.voice_profile.speed),
          }
        : null,

    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export async function createAgentRevision(
  agent: Agent,
  createdBy?: string | null,
  voiceProfile?: VoiceProfile | null
): Promise<AgentRevision> {
  const agentType = findAgentType(
    agent.agentTypeKey,
    agent.agentTypeVersion
  );

  if (!agentType) {
    throw new Error(
      `Unknown agent type: ${agent.agentTypeKey}:v${agent.agentTypeVersion}`
    );
  }

  const nextRevisionResult = await db.query(
    `
      SELECT COALESCE(MAX(revision_number), 0) + 1 AS next_revision
      FROM agent_revisions
      WHERE agent_id = $1
        AND organization_id = $2
    `,
    [agent.id, agent.organizationId]
  );

  const revisionNumber = Number(
    nextRevisionResult.rows[0].next_revision
  );

  const configuredCapabilities =
    agent.configuration.enabled_capabilities;

  const capabilities: AgentCapability[] =
    Array.isArray(configuredCapabilities)
      ? configuredCapabilities.filter(
          (capability): capability is AgentCapability =>
            agentType.capabilities.includes(
              capability as AgentCapability,
            ),
        )
      : [...agentType.capabilities];

  const result = await db.query(
    `
      INSERT INTO agent_revisions (
        organization_id,
        agent_id,
        revision_number,
        agent_name,
        agent_type_key,
        agent_type_version,
        configuration,
        capabilities,
        runtime_profile,
        voice_profile,
        created_by
      )
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9,
        $10,
        $11
      )
      RETURNING *
    `,
    [
      agent.organizationId,
      agent.id,
      revisionNumber,
      agent.name,
      agentType.key,
      agentType.version,
      JSON.stringify(agent.configuration),
      JSON.stringify(capabilities),
      agentType.runtimeProfile,
      JSON.stringify(
        voiceProfile
          ? {
              id: voiceProfile.id,
              name: voiceProfile.name,
              language: voiceProfile.language,
              locale: voiceProfile.locale,
              dialect: voiceProfile.dialect,
              script: voiceProfile.script,
              normalization:
                voiceProfile.normalization,
              voice: voiceProfile.voice,
              style: voiceProfile.style,
              speed: voiceProfile.speed,
            }
          : {}
      ),
      createdBy ?? null,
    ]
  );

  return mapRevision(result.rows[0]);
}

export async function getAgentRevision(
  organizationId: string,
  agentId: string,
  revisionNumber: number
): Promise<AgentRevision | null> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_revisions
      WHERE organization_id = $1
        AND agent_id = $2
        AND revision_number = $3
      LIMIT 1
    `,
    [
      organizationId,
      agentId,
      revisionNumber,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapRevision(result.rows[0]);
}

export async function getAgentRevisionById(
  organizationId: string,
  agentId: string,
  revisionId: string
): Promise<AgentRevision | null> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_revisions
      WHERE organization_id = $1
        AND agent_id = $2
        AND id = $3
      LIMIT 1
    `,
    [
      organizationId,
      agentId,
      revisionId,
    ]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapRevision(result.rows[0]);
}

export async function listAgentRevisions(
  organizationId: string,
  agentId: string
): Promise<AgentRevision[]> {
  const result = await db.query(
    `
      SELECT *
      FROM agent_revisions
      WHERE organization_id = $1
        AND agent_id = $2
      ORDER BY revision_number DESC
    `,
    [organizationId, agentId]
  );

  return result.rows.map(mapRevision);
}
