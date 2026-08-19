-- ============================================================
-- 5F.1 Commercial Payments
-- ============================================================

CREATE TABLE commercial_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  invoice_id UUID NOT NULL
    REFERENCES commercial_invoices(id)
    ON DELETE RESTRICT,

  amount_minor BIGINT NOT NULL
    CHECK (amount_minor > 0),

  currency TEXT NOT NULL
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'succeeded',
        'failed',
        'refunded',
        'void'
      )
    ),

  provider TEXT NOT NULL,

  provider_payment_id TEXT NOT NULL,

  reference TEXT,

  attempted_at TIMESTAMPTZ,

  completed_at TIMESTAMPTZ,

  failed_at TIMESTAMPTZ,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_payments_provider_identity_unique
    UNIQUE (
      provider,
      provider_payment_id
    ),

  CONSTRAINT commercial_payments_completed_state_valid
    CHECK (
      (
        status = 'succeeded'
        AND completed_at IS NOT NULL
      )
      OR
      (
        status <> 'succeeded'
      )
    ),

  CONSTRAINT commercial_payments_failed_state_valid
    CHECK (
      (
        status = 'failed'
        AND failed_at IS NOT NULL
      )
      OR
      (
        status <> 'failed'
      )
    )
);

CREATE INDEX idx_commercial_payments_organization
  ON commercial_payments(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_payments_invoice
  ON commercial_payments(
    invoice_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_payments_status
  ON commercial_payments(
    organization_id,
    status
  );

CREATE INDEX idx_commercial_payments_provider
  ON commercial_payments(
    provider,
    provider_payment_id
  );
