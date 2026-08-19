-- ============================================================
-- 5G.5 Commercial Payment Refunds
-- ============================================================

CREATE TABLE commercial_payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  payment_id UUID NOT NULL
    REFERENCES commercial_payments(id)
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

  status TEXT NOT NULL DEFAULT 'succeeded'
    CHECK (
      status IN (
        'succeeded',
        'failed',
        'void'
      )
    ),

  provider TEXT NOT NULL,

  provider_refund_id TEXT NOT NULL,

  reason TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_payment_refunds_provider_identity_unique
    UNIQUE (
      provider,
      provider_refund_id
    )
);

CREATE INDEX idx_commercial_payment_refunds_organization
  ON commercial_payment_refunds(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_payment_refunds_payment
  ON commercial_payment_refunds(
    payment_id,
    created_at
  );

CREATE INDEX idx_commercial_payment_refunds_invoice
  ON commercial_payment_refunds(
    invoice_id,
    created_at
  );
