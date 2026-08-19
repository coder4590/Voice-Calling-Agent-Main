-- ============================================================
-- 5F.5 Commercial Payment Allocations
-- ============================================================

CREATE TABLE commercial_payment_allocations (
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

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_payment_allocations_payment_invoice_unique
    UNIQUE (
      payment_id,
      invoice_id
    )
);

CREATE INDEX idx_commercial_payment_allocations_organization
  ON commercial_payment_allocations(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_payment_allocations_payment
  ON commercial_payment_allocations(
    payment_id
  );

CREATE INDEX idx_commercial_payment_allocations_invoice
  ON commercial_payment_allocations(
    invoice_id,
    created_at
  );
