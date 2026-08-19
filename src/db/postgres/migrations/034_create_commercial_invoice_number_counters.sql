-- ============================================================
-- 5E.3 Commercial Invoice Number Counters
-- ============================================================

CREATE TABLE commercial_invoice_number_counters (
  invoice_year INTEGER PRIMARY KEY,

  last_number BIGINT NOT NULL DEFAULT 0
    CHECK (last_number >= 0),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
