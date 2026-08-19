ALTER TABLE recordings
  ADD COLUMN retention_expires_at TIMESTAMPTZ;

CREATE INDEX idx_recordings_retention_expires_at
  ON recordings(
    retention_expires_at
  )
  WHERE retention_expires_at IS NOT NULL;
