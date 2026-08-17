ALTER TABLE voice_profiles
ADD COLUMN locale TEXT NOT NULL DEFAULT 'en-PK';

ALTER TABLE voice_profiles
ADD COLUMN script TEXT NOT NULL DEFAULT 'latin';

ALTER TABLE voice_profiles
ADD COLUMN normalization TEXT NOT NULL DEFAULT 'none';

CREATE INDEX idx_voice_profiles_organization_language
  ON voice_profiles(
    organization_id,
    language,
    locale
);
