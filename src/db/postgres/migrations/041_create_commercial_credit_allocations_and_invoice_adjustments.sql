-- ============================================================
-- 5G.2 Credit Allocations
-- ============================================================

CREATE TABLE commercial_credit_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  credit_id UUID NOT NULL
    REFERENCES commercial_credits(id)
    ON DELETE RESTRICT,

  invoice_id UUID NOT NULL
    REFERENCES commercial_invoices(id)
    ON DELETE RESTRICT,

  amount_minor BIGINT NOT NULL
    CHECK (amount_minor > 0),

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_credit_allocations_unique
    UNIQUE (
      credit_id,
      invoice_id
    )
);

CREATE INDEX idx_commercial_credit_allocations_organization
  ON commercial_credit_allocations(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_credit_allocations_credit
  ON commercial_credit_allocations(
    credit_id
  );

CREATE INDEX idx_commercial_credit_allocations_invoice
  ON commercial_credit_allocations(
    invoice_id,
    created_at
  );

-- ============================================================
-- 5G.3 Invoice Adjustments
-- ============================================================

CREATE TABLE commercial_invoice_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  invoice_id UUID NOT NULL
    REFERENCES commercial_invoices(id)
    ON DELETE RESTRICT,

  adjustment_type TEXT NOT NULL
    CHECK (
      adjustment_type IN (
        'credit',
        'debit'
      )
    ),

  amount_minor BIGINT NOT NULL
    CHECK (amount_minor > 0),

  reason TEXT NOT NULL,

  reference TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_commercial_invoice_adjustments_organization
  ON commercial_invoice_adjustments(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_invoice_adjustments_invoice
  ON commercial_invoice_adjustments(
    invoice_id,
    created_at
  );
