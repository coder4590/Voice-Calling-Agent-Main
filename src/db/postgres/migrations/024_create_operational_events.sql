CREATE TABLE operational_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  agent_id UUID
    REFERENCES agents(id)
    ON DELETE SET NULL,

  revision_id UUID
    REFERENCES agent_revisions(id)
    ON DELETE SET NULL,

  deployment_id UUID
    REFERENCES agent_deployments(id)
    ON DELETE SET NULL,

  call_id UUID
    REFERENCES calls(id)
    ON DELETE SET NULL,

  correlation_id TEXT NOT NULL,

  level TEXT NOT NULL
    CHECK (
      level IN (
        'debug',
        'info',
        'warn',
        'error'
      )
    ),

  event_type TEXT NOT NULL,
  message TEXT NOT NULL,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT operational_events_event_type_not_empty
    CHECK (BTRIM(event_type) <> ''),

  CONSTRAINT operational_events_message_not_empty
    CHECK (BTRIM(message) <> ''),

  CONSTRAINT operational_events_correlation_not_empty
    CHECK (BTRIM(correlation_id) <> '')
);

CREATE INDEX idx_operational_events_org_created_at
  ON operational_events(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_operational_events_correlation_id
  ON operational_events(correlation_id);

CREATE INDEX idx_operational_events_call_id
  ON operational_events(call_id);

CREATE INDEX idx_operational_events_deployment_id
  ON operational_events(deployment_id);

CREATE INDEX idx_operational_events_level
  ON operational_events(
    organization_id,
    level,
    created_at DESC
  );

CREATE INDEX idx_operational_events_event_type
  ON operational_events(
    organization_id,
    event_type,
    created_at DESC
  );
