-- ============================================================
-- 5G.9 Commercial Invoice Collection State
-- ============================================================

CREATE TABLE commercial_invoice_collection_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  invoice_id UUID NOT NULL
    REFERENCES commercial_invoices(id)
    ON DELETE RESTRICT,

  status TEXT NOT NULL DEFAULT 'not_due'
    CHECK (
      status IN (
        'not_due',
        'due',
        'past_due',
        'collection',
        'resolved'
      )
    ),

  grace_until TIMESTAMPTZ,

  retry_count INTEGER NOT NULL DEFAULT 0
    CHECK (retry_count >= 0),

  last_retry_at TIMESTAMPTZ,

  resolved_at TIMESTAMPTZ,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_invoice_collection_unique_invoice
    UNIQUE (
      invoice_id
    )
);

CREATE INDEX idx_commercial_invoice_collection_organization
  ON commercial_invoice_collection_states(
    organization_id,
    status,
    updated_at DESC
  );

CREATE INDEX idx_commercial_invoice_collection_due
  ON commercial_invoice_collection_states(
    status,
    grace_until
  );
