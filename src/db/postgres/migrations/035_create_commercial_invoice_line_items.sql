-- ============================================================
-- 5E.4 Commercial Invoice Line Items
-- ============================================================

CREATE TABLE commercial_invoice_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  invoice_id UUID NOT NULL
    REFERENCES commercial_invoices(id)
    ON DELETE RESTRICT,

  line_number INTEGER NOT NULL
    CHECK (line_number > 0),

  description TEXT NOT NULL,

  quantity NUMERIC(20, 6) NOT NULL
    CHECK (quantity > 0),

  unit_price_minor BIGINT NOT NULL
    CHECK (unit_price_minor >= 0),

  line_total_minor BIGINT NOT NULL
    CHECK (line_total_minor >= 0),

  currency TEXT NOT NULL
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_invoice_line_items_total_valid
    CHECK (
      line_total_minor =
        ROUND(
          quantity * unit_price_minor
        )
    ),

  CONSTRAINT commercial_invoice_line_items_unique_number
    UNIQUE (
      invoice_id,
      line_number
    )
);

CREATE INDEX idx_commercial_invoice_line_items_invoice
  ON commercial_invoice_line_items(
    invoice_id,
    line_number
  );
