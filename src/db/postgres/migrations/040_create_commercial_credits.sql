-- ============================================================
-- 5G.1 Commercial Credits
-- ============================================================

CREATE TABLE commercial_credits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  amount_minor BIGINT NOT NULL
    CHECK (amount_minor > 0),

  currency TEXT NOT NULL
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  status TEXT NOT NULL DEFAULT 'available'
    CHECK (
      status IN (
        'available',
        'exhausted',
        'void'
      )
    ),

  source TEXT NOT NULL,

  reference TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_commercial_credits_organization
  ON commercial_credits(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_credits_status
  ON commercial_credits(
    organization_id,
    status
  );
