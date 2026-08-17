ALTER TABLE agent_deployments
  ADD COLUMN health_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (
      health_status IN (
        'unknown',
        'healthy',
        'degraded',
        'unhealthy'
      )
    ),
  ADD COLUMN health_message TEXT,
  ADD COLUMN last_health_check_at TIMESTAMPTZ;

CREATE INDEX idx_agent_deployments_health_status
  ON agent_deployments(organization_id, health_status);