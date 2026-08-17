ALTER TABLE agent_deployments
  ADD COLUMN idempotency_key TEXT;

CREATE UNIQUE INDEX idx_agent_deployments_organization_idempotency
  ON agent_deployments(organization_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;