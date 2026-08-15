CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  agent_type_key TEXT NOT NULL,
  agent_type_version INTEGER NOT NULL,

  name TEXT NOT NULL,
  description TEXT,

  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'paused', 'archived')),

  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT agents_type_version_valid
    CHECK (agent_type_version > 0)
);

CREATE INDEX idx_agents_organization_id
  ON agents(organization_id);

CREATE INDEX idx_agents_type
  ON agents(agent_type_key, agent_type_version);

CREATE INDEX idx_agents_organization_status
  ON agents(organization_id, status);