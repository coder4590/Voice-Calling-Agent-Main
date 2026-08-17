CREATE TABLE test_executions (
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

  provider TEXT NOT NULL,

  runtime_profile TEXT NOT NULL,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'running',
        'completed',
        'failed'
      )
    ),

  created_by UUID
    REFERENCES users(id)
    ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_test_executions_organization_id
  ON test_executions(organization_id);

CREATE INDEX idx_test_executions_agent_id
  ON test_executions(agent_id);

CREATE INDEX idx_test_executions_revision_id
  ON test_executions(revision_id);

CREATE INDEX idx_test_executions_status
  ON test_executions(organization_id, status);

CREATE INDEX idx_test_executions_agent_created_at
  ON test_executions(agent_id, created_at DESC);
