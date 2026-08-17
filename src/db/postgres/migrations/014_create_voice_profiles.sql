CREATE TABLE voice_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  name TEXT NOT NULL,

  language TEXT NOT NULL,

  dialect TEXT,

  voice TEXT NOT NULL,

  style TEXT,

  speed DOUBLE PRECISION NOT NULL DEFAULT 1.0
    CHECK (speed > 0 AND speed <= 2.0),

  created_by UUID
    REFERENCES users(id)
    ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_voice_profiles_organization_id
  ON voice_profiles(organization_id);

CREATE INDEX idx_voice_profiles_organization_created_at
  ON voice_profiles(organization_id, created_at DESC);
