-- ============================================================
-- 5E.2 Commercial Invoices
-- ============================================================

CREATE TABLE commercial_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  subscription_id UUID NOT NULL
    REFERENCES commercial_subscriptions(id)
    ON DELETE RESTRICT,

  billing_period_id UUID NOT NULL
    REFERENCES commercial_billing_periods(id)
    ON DELETE RESTRICT,

  invoice_number TEXT NOT NULL,

  issued_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,

  currency TEXT NOT NULL
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  subtotal_minor BIGINT NOT NULL
    CHECK (subtotal_minor >= 0),

  total_minor BIGINT NOT NULL
    CHECK (total_minor >= 0),

  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (
      status IN (
        'draft',
        'issued',
        'void'
      )
    ),

  payment_status TEXT NOT NULL DEFAULT 'not_paid'
    CHECK (
      payment_status IN (
        'not_paid',
        'partially_paid',
        'paid'
      )
    ),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_invoices_total_valid
    CHECK (
      total_minor >= subtotal_minor
    ),

  CONSTRAINT commercial_invoices_issued_state_valid
    CHECK (
      (
        status = 'draft'
        AND issued_at IS NULL
      )
      OR
      (
        status IN ('issued', 'void')
        AND issued_at IS NOT NULL
      )
    ),

  CONSTRAINT commercial_invoices_unique_period
    UNIQUE (
      billing_period_id
    )
);

CREATE UNIQUE INDEX idx_commercial_invoices_invoice_number
  ON commercial_invoices(invoice_number);

CREATE INDEX idx_commercial_invoices_organization
  ON commercial_invoices(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_invoices_subscription
  ON commercial_invoices(
    subscription_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_invoices_billing_period
  ON commercial_invoices(
    billing_period_id
  );

CREATE INDEX idx_commercial_invoices_status
  ON commercial_invoices(
    organization_id,
    status
  );
