ALTER TABLE calls
  ADD COLUMN answered_at TIMESTAMPTZ;

ALTER TABLE calls
  ADD CONSTRAINT calls_answered_at_valid
  CHECK (
    answered_at IS NULL
    OR (
      answered_at >= started_at
      AND (
        ended_at IS NULL
        OR answered_at <= ended_at
      )
    )
  );

CREATE INDEX idx_calls_organization_answered_at
  ON calls(
    organization_id,
    answered_at DESC
  );
