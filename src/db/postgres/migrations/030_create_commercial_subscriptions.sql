-- ============================================================
-- 5B.3 Commercial Subscriptions
-- ============================================================

-- Ensure a plan version can be referenced together with its
-- owning plan, preventing plan/version identity mismatches.
ALTER TABLE commercial_plan_versions
  ADD CONSTRAINT commercial_plan_versions_id_plan_id_key
  UNIQUE (
    id,
    plan_id
);


CREATE TABLE commercial_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  plan_id UUID NOT NULL
    REFERENCES commercial_plans(id)
    ON DELETE RESTRICT,

  plan_version_id UUID NOT NULL,

  status TEXT NOT NULL DEFAULT 'trialing'
    CHECK (
      status IN (
        'trialing',
        'active',
        'past_due',
        'canceled'
      )
    ),

  billing_interval TEXT NOT NULL
    CHECK (
      billing_interval IN (
        'monthly',
        'yearly'
      )
    ),

  currency TEXT NOT NULL
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  amount_minor BIGINT NOT NULL
    CHECK (
      amount_minor >= 0
    ),

  catalog_snapshot JSONB NOT NULL,

  snapshot_version INTEGER NOT NULL DEFAULT 1
    CHECK (
      snapshot_version = 1
    ),

  started_at TIMESTAMPTZ NOT NULL,

  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end TIMESTAMPTZ NOT NULL,

  canceled_at TIMESTAMPTZ,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_subscriptions_plan_version_fk
    FOREIGN KEY (
      plan_version_id,
      plan_id
    )
    REFERENCES commercial_plan_versions(
      id,
      plan_id
    )
    ON DELETE RESTRICT,

  CONSTRAINT commercial_subscriptions_period_valid
    CHECK (
      current_period_end > current_period_start
    ),

  CONSTRAINT commercial_subscriptions_cancel_state_valid
    CHECK (
      canceled_at IS NULL
      OR status = 'canceled'
    )
);


CREATE INDEX idx_commercial_subscriptions_organization
  ON commercial_subscriptions(
    organization_id
  );

CREATE INDEX idx_commercial_subscriptions_organization_status
  ON commercial_subscriptions(
    organization_id,
    status
  );

CREATE INDEX idx_commercial_subscriptions_plan_version
  ON commercial_subscriptions(
    plan_version_id
  );

CREATE INDEX idx_commercial_subscriptions_period
  ON commercial_subscriptions(
    organization_id,
    current_period_end
  );


-- v1 allows at most one non-terminal subscription per organization.
CREATE UNIQUE INDEX idx_commercial_subscriptions_one_current
  ON commercial_subscriptions(
    organization_id
  )
  WHERE status IN (
    'trialing',
    'active',
    'past_due'
  );
