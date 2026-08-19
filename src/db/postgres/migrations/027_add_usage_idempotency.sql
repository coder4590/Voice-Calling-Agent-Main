ALTER TABLE usage_events
  ADD COLUMN idempotency_key TEXT;

CREATE UNIQUE INDEX idx_usage_events_organization_idempotency
  ON usage_events(
    organization_id,
    idempotency_key
  )
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX idx_usage_events_organization_recorded_id
  ON usage_events(
    organization_id,
    recorded_at DESC,
    id
  );
