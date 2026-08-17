CREATE TABLE agent_deployments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  agent_id UUID NOT NULL
    REFERENCES agents(id)
    ON DELETE CASCADE,

  revision_id UUID NOT NULL
    REFERENCES agent_revisions(id)
    ON DELETE RESTRICT,

  environment TEXT NOT NULL
    CHECK (environment IN ('development', 'staging', 'production')),

  provider TEXT NOT NULL,

  runtime_profile TEXT NOT NULL,

  agent_type_key TEXT NOT NULL,
  agent_type_version INTEGER NOT NULL,

  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'validating',
        'deploying',
        'active',
        'failed',
        'stopping',
        'stopped',
        'rolled_back'
      )
    ),

  created_by UUID
    REFERENCES users(id)
    ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  stopped_at TIMESTAMPTZ,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  CONSTRAINT agent_deployments_type_version_valid
    CHECK (agent_type_version > 0)
);

CREATE INDEX idx_agent_deployments_organization_id
  ON agent_deployments(organization_id);

CREATE INDEX idx_agent_deployments_agent_id
  ON agent_deployments(agent_id);

CREATE INDEX idx_agent_deployments_revision_id
  ON agent_deployments(revision_id);

CREATE INDEX idx_agent_deployments_agent_environment
  ON agent_deployments(agent_id, environment);

CREATE INDEX idx_agent_deployments_status
  ON agent_deployments(organization_id, status);