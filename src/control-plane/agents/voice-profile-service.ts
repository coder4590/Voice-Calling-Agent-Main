import { db } from "../../db/postgres/client";
import type {
  LanguageDialect,
  LanguageNormalization,
  LanguageProfile,
  LanguageScript,
  LanguageCode,
  LocaleCode,
} from "../language/types";
import {
  validateLanguageProfile,
} from "../language/validation";

export type VoiceProfile = {
  id: string;

  organizationId: string;

  name: string;

  language: LanguageCode;
  locale: LocaleCode;
  dialect: LanguageDialect;
  script: LanguageScript;
  normalization: LanguageNormalization;

  voice: string;
  style: string | null;

  speed: number;

  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateVoiceProfileInput = {
  organizationId: string;

  name: string;

  language: LanguageCode;
  locale: LocaleCode;
  dialect: LanguageDialect;
  script: LanguageScript;
  normalization?: LanguageNormalization;

  voice: string;
  style?: string | null;

  speed?: number;

  createdBy?: string | null;
};

export type UpdateVoiceProfileInput = {
  name?: string;

  language?: LanguageCode;
  locale?: LocaleCode;
  dialect?: LanguageDialect;
  script?: LanguageScript;
  normalization?: LanguageNormalization;

  voice?: string;
  style?: string | null;

  speed?: number;
};

function mapVoiceProfile(
  row: any
): VoiceProfile {
  return {
    id: row.id,

    organizationId:
      row.organization_id,

    name: row.name,

    language:
      row.language,

    locale:
      row.locale,

    dialect:
      row.dialect,

    script:
      row.script,

    normalization:
      row.normalization,

    voice:
      row.voice,

    style:
      row.style ?? null,

    speed:
      Number(row.speed),

    createdBy:
      row.created_by ?? null,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function validateText(
  value: string,
  field: string
): string {
  const normalized =
    value.trim();

  if (!normalized) {
    throw new Error(
      `${field} is required`
    );
  }

  return normalized;
}

function validateSpeed(
  speed: number
): number {
  if (
    !Number.isFinite(speed) ||
    speed <= 0 ||
    speed > 2
  ) {
    throw new Error(
      "Voice profile speed must be greater than 0 and less than or equal to 2"
    );
  }

  return speed;
}

export async function createVoiceProfile(
  input: CreateVoiceProfileInput
): Promise<VoiceProfile> {
  const name =
    validateText(
      input.name,
      "Voice profile name"
    );

  const language =
    validateText(
      input.language,
      "Voice profile language"
    ) as LanguageCode;

  const locale =
    input.locale;

  const dialect =
    input.dialect;

  const script =
    input.script;

  const normalization =
    input.normalization ?? "none";

  const languageProfile:
    LanguageProfile = {
    language,
    locale,
    dialect,
    script,
    normalization,
  };

  validateLanguageProfile(
    languageProfile
  );

  const voice =
    validateText(
      input.voice,
      "Voice profile voice"
    );

  const speed =
    validateSpeed(
      input.speed ?? 1
    );

  const result =
    await db.query(
      `
        INSERT INTO voice_profiles (
          organization_id,
          name,
          language,
          locale,
          dialect,
          script,
          normalization,
          voice,
          style,
          speed,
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
        input.organizationId,
        name,
        language,
        locale,
        dialect,
        script,
        normalization,
        voice,
        input.style?.trim() ||
          null,
        speed,
        input.createdBy ?? null,
      ]
    );

  return mapVoiceProfile(
    result.rows[0]
  );
}

export async function getVoiceProfile(
  organizationId: string,
  voiceProfileId: string
): Promise<VoiceProfile | null> {
  const result =
    await db.query(
      `
        SELECT *
        FROM voice_profiles
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        voiceProfileId,
      ]
    );

  if (result.rows.length === 0) {
    return null;
  }

  return mapVoiceProfile(
    result.rows[0]
  );
}

export async function listVoiceProfiles(
  organizationId: string
): Promise<VoiceProfile[]> {
  const result =
    await db.query(
      `
        SELECT *
        FROM voice_profiles
        WHERE organization_id = $1
        ORDER BY created_at DESC
      `,
      [organizationId]
    );

  return result.rows.map(
    mapVoiceProfile
  );
}

export async function updateVoiceProfile(
  organizationId: string,
  voiceProfileId: string,
  input: UpdateVoiceProfileInput
): Promise<VoiceProfile | null> {
  const existing =
    await getVoiceProfile(
      organizationId,
      voiceProfileId
    );

  if (!existing) {
    return null;
  }

  const name =
    input.name !== undefined
      ? validateText(
          input.name,
          "Voice profile name"
        )
      : existing.name;

  const language =
    input.language ??
    existing.language;

  const locale =
    input.locale ??
    existing.locale;

  const dialect =
    input.dialect ??
    existing.dialect;

  const script =
    input.script ??
    existing.script;

  const normalization =
    input.normalization ??
    existing.normalization;

  const languageProfile:
    LanguageProfile = {
    language,
    locale,
    dialect,
    script,
    normalization,
  };

  validateLanguageProfile(
    languageProfile
  );

  const voice =
    input.voice !== undefined
      ? validateText(
          input.voice,
          "Voice profile voice"
        )
      : existing.voice;

  const speed =
    input.speed !== undefined
      ? validateSpeed(input.speed)
      : existing.speed;

  const style =
    input.style !== undefined
      ? input.style?.trim() ||
        null
      : existing.style;

  const result =
    await db.query(
      `
        UPDATE voice_profiles
        SET
          name = $3,
          language = $4,
          locale = $5,
          dialect = $6,
          script = $7,
          normalization = $8,
          voice = $9,
          style = $10,
          speed = $11,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
        RETURNING *
      `,
      [
        organizationId,
        voiceProfileId,
        name,
        language,
        locale,
        dialect,
        script,
        normalization,
        voice,
        style,
        speed,
      ]
    );

  if (result.rows.length === 0) {
    return null;
  }

  return mapVoiceProfile(
    result.rows[0]
  );
}
