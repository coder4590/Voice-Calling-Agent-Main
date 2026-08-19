CREATE TABLE usage_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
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

  provider TEXT,

  metric TEXT NOT NULL,

  unit TEXT NOT NULL,

  quantity NUMERIC(20, 6) NOT NULL,

  measurement_quality TEXT NOT NULL DEFAULT 'measured'
    CHECK (
      measurement_quality IN (
        'measured',
        'estimated'
      )
    ),

  source TEXT NOT NULL,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT usage_events_metric_not_empty
    CHECK (BTRIM(metric) <> ''),

  CONSTRAINT usage_events_unit_not_empty
    CHECK (BTRIM(unit) <> ''),

  CONSTRAINT usage_events_source_not_empty
    CHECK (BTRIM(source) <> ''),

  CONSTRAINT usage_events_quantity_non_negative
    CHECK (quantity >= 0)
);

CREATE INDEX idx_usage_events_organization_recorded_at
  ON usage_events(
    organization_id,
    recorded_at DESC
  );

CREATE INDEX idx_usage_events_call_id
  ON usage_events(call_id);

CREATE INDEX idx_usage_events_agent_id
  ON usage_events(agent_id);

CREATE INDEX idx_usage_events_deployment_id
  ON usage_events(deployment_id);

CREATE INDEX idx_usage_events_metric_recorded_at
  ON usage_events(
    organization_id,
    metric,
    recorded_at DESC
  );
