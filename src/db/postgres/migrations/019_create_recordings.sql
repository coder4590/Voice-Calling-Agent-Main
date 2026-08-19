CREATE TABLE recordings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  call_id UUID NOT NULL UNIQUE
    REFERENCES calls(id)
    ON DELETE CASCADE,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'recording',
        'available',
        'failed'
      )
    ),

  storage_key TEXT,
  content_type TEXT,
  size_bytes BIGINT,
  duration_seconds INTEGER,

  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,

  failure_code TEXT,
  failure_message TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT recordings_storage_data_valid
    CHECK (
      status IN ('pending', 'recording', 'failed')
      OR (
        storage_key IS NOT NULL
        AND content_type IS NOT NULL
        AND size_bytes IS NOT NULL
      )
    ),

  CONSTRAINT recordings_size_valid
    CHECK (
      size_bytes IS NULL
      OR size_bytes >= 0
    ),

  CONSTRAINT recordings_duration_valid
    CHECK (
      duration_seconds IS NULL
      OR duration_seconds >= 0
    ),

  CONSTRAINT recordings_time_range_valid
    CHECK (
      ended_at IS NULL
      OR started_at IS NULL
      OR ended_at >= started_at
    ),

  CONSTRAINT recordings_failure_data_valid
    CHECK (
      status <> 'failed'
      OR failure_code IS NOT NULL
    )
);

CREATE INDEX idx_recordings_organization_id
  ON recordings(organization_id);

CREATE INDEX idx_recordings_organization_status
  ON recordings(
    organization_id,
    status
  );

CREATE INDEX idx_recordings_call_id
  ON recordings(call_id);

CREATE INDEX idx_recordings_organization_created_at
  ON recordings(
    organization_id,
    created_at DESC
  );
