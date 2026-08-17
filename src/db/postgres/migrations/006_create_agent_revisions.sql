CREATE TABLE agent_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  agent_id UUID NOT NULL
    REFERENCES agents(id)
    ON DELETE CASCADE,

  revision_number INTEGER NOT NULL,

  agent_type_key TEXT NOT NULL,
  agent_type_version INTEGER NOT NULL,

  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,

  capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,

  runtime_profile TEXT NOT NULL,

  created_by UUID
    REFERENCES users(id)
    ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT agent_revisions_revision_number_valid
    CHECK (revision_number > 0),

  CONSTRAINT agent_revisions_type_version_valid
    CHECK (agent_type_version > 0),

  CONSTRAINT agent_revisions_unique_number
    UNIQUE (agent_id, revision_number)
);

CREATE INDEX idx_agent_revisions_organization_id
  ON agent_revisions(organization_id);

CREATE INDEX idx_agent_revisions_agent_id
  ON agent_revisions(agent_id);

CREATE INDEX idx_agent_revisions_agent_created_ats
  ON agent_revisions(agent_id, created_at DESC);