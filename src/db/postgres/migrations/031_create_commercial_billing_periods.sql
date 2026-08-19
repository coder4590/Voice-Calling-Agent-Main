-- ============================================================
-- 5D.2 Immutable Commercial Billing Period Ledger
-- ============================================================

CREATE TABLE commercial_billing_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  subscription_id UUID NOT NULL
    REFERENCES commercial_subscriptions(id)
    ON DELETE RESTRICT,

  plan_id UUID NOT NULL
    REFERENCES commercial_plans(id)
    ON DELETE RESTRICT,

  plan_version_id UUID NOT NULL,

  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,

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

  status TEXT NOT NULL DEFAULT 'open'
    CHECK (
      status IN (
        'open',
        'finalized'
      )
    ),

  finalized_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_billing_periods_plan_version_fk
    FOREIGN KEY (
      plan_version_id,
      plan_id
    )
    REFERENCES commercial_plan_versions(
      id,
      plan_id
    )
    ON DELETE RESTRICT,

  CONSTRAINT commercial_billing_periods_period_valid
    CHECK (
      period_end > period_start
    ),

  CONSTRAINT commercial_billing_periods_finalization_valid
    CHECK (
      (
        status = 'open'
        AND finalized_at IS NULL
      )
      OR
      (
        status = 'finalized'
        AND finalized_at IS NOT NULL
      )
    )
);

CREATE UNIQUE INDEX idx_commercial_billing_periods_subscription_period
  ON commercial_billing_periods(
    subscription_id,
    period_start,
    period_end
  );

CREATE UNIQUE INDEX idx_commercial_billing_periods_one_open
  ON commercial_billing_periods(subscription_id)
  WHERE status = 'open';

CREATE INDEX idx_commercial_billing_periods_organization
  ON commercial_billing_periods(
    organization_id,
    period_start DESC
  );

CREATE INDEX idx_commercial_billing_periods_subscription
  ON commercial_billing_periods(
    subscription_id,
    period_start DESC
  );

CREATE INDEX idx_commercial_billing_periods_plan_version
  ON commercial_billing_periods(
    plan_version_id
  );
