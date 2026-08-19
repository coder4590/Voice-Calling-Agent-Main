-- ============================================================
-- 5H.13 Commercial Usage Reservations
-- ============================================================

CREATE TABLE commercial_usage_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  subscription_id UUID NOT NULL
    REFERENCES commercial_subscriptions(id)
    ON DELETE RESTRICT,

  allowance_key TEXT NOT NULL,

  metric TEXT NOT NULL,

  unit TEXT NOT NULL,

  quantity NUMERIC(20, 6) NOT NULL
    CHECK (quantity > 0),

  status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (
      status IN (
        'reserved',
        'committed',
        'released'
      )
    ),

  idempotency_key TEXT NOT NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  committed_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  CONSTRAINT commercial_usage_reservations_idempotency_unique
    UNIQUE (
      organization_id,
      idempotency_key
    ),

  CONSTRAINT commercial_usage_reservations_commit_valid
    CHECK (
      (
        status <> 'committed'
        AND committed_at IS NULL
      )
      OR
      (
        status = 'committed'
        AND committed_at IS NOT NULL
      )
    ),

  CONSTRAINT commercial_usage_reservations_release_valid
    CHECK (
      (
        status <> 'released'
        AND released_at IS NULL
      )
      OR
      (
        status = 'released'
        AND released_at IS NOT NULL
      )
    )
);

CREATE INDEX idx_commercial_usage_reservations_subscription
  ON commercial_usage_reservations(
    subscription_id,
    status
  );

CREATE INDEX idx_commercial_usage_reservations_allowance
  ON commercial_usage_reservations(
    organization_id,
    subscription_id,
    allowance_key,
    status
  );

CREATE INDEX idx_commercial_usage_reservations_created
  ON commercial_usage_reservations(
    organization_id,
    created_at DESC
  );
