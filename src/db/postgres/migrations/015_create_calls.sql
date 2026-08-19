CREATE TABLE calls (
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

  deployment_id UUID NOT NULL
    REFERENCES agent_deployments(id)
    ON DELETE RESTRICT,

  provider TEXT NOT NULL,

  direction TEXT NOT NULL DEFAULT 'inbound'
    CHECK (
      direction IN (
        'inbound',
        'outbound'
      )
    ),

  caller_number TEXT,
  destination_number TEXT,

  status TEXT NOT NULL DEFAULT 'active'
    CHECK (
      status IN (
        'active',
        'completed',
        'failed'
      )
    ),

  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,

  failure_code TEXT,
  failure_message TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT calls_ended_at_valid
    CHECK (
      ended_at IS NULL
      OR ended_at >= started_at
    ),

  CONSTRAINT calls_failure_data_valid
    CHECK (
      status <> 'failed'
      OR failure_code IS NOT NULL
    )
);

CREATE INDEX idx_calls_organization_id
  ON calls(organization_id);

CREATE INDEX idx_calls_organization_started_at
  ON calls(
    organization_id,
    started_at DESC
  );

CREATE INDEX idx_calls_agent_id
  ON calls(agent_id);

CREATE INDEX idx_calls_revision_id
  ON calls(revision_id);

CREATE INDEX idx_calls_deployment_id
  ON calls(deployment_id);

CREATE INDEX idx_calls_status
  ON calls(
    organization_id,
    status
  );