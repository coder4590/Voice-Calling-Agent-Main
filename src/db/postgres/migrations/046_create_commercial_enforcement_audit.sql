-- ============================================================
-- 5H.15 Commercial Enforcement Audit
-- ============================================================

CREATE TABLE commercial_enforcement_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  subscription_id UUID
    REFERENCES commercial_subscriptions(id)
    ON DELETE RESTRICT,

  reservation_id UUID
    REFERENCES commercial_usage_reservations(id)
    ON DELETE RESTRICT,

  operation_kind TEXT NOT NULL,

  operation_key TEXT NOT NULL,

  action TEXT NOT NULL,

  decision TEXT NOT NULL,

  allowance_key TEXT,

  quantity NUMERIC(20, 6),

  reason TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_commercial_enforcement_audit_organization
  ON commercial_enforcement_audit(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_commercial_enforcement_audit_subscription
  ON commercial_enforcement_audit(
    subscription_id,
    created_at DESC
);

CREATE INDEX idx_commercial_enforcement_audit_reservation
  ON commercial_enforcement_audit(
    reservation_id,
    created_at DESC
);
