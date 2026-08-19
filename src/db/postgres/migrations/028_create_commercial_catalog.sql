-- ============================================================
-- 5A.3 Commercial Catalog
-- ============================================================

CREATE TABLE commercial_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',

  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (
      status IN (
        'draft',
        'active',
        'archived'
      )
    ),

  visibility TEXT NOT NULL DEFAULT 'public'
    CHECK (
      visibility IN (
        'public',
        'private'
      )
    ),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_plans_key_not_empty
    CHECK (BTRIM(key) <> ''),

  CONSTRAINT commercial_plans_name_not_empty
    CHECK (BTRIM(name) <> '')
);

CREATE UNIQUE INDEX idx_commercial_plans_key
  ON commercial_plans(key);

CREATE INDEX idx_commercial_plans_status
  ON commercial_plans(status);

CREATE INDEX idx_commercial_plans_visibility
  ON commercial_plans(visibility);


CREATE TABLE commercial_plan_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  plan_id UUID NOT NULL
    REFERENCES commercial_plans(id)
    ON DELETE CASCADE,

  version INTEGER NOT NULL,

  effective_from TIMESTAMPTZ NOT NULL,
  effective_until TIMESTAMPTZ,

  price_id UUID,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_plan_versions_version_valid
    CHECK (version > 0),

  CONSTRAINT commercial_plan_versions_effective_window_valid
    CHECK (
      effective_until IS NULL
      OR effective_until > effective_from
    ),

  CONSTRAINT commercial_plan_versions_unique_number
    UNIQUE (
      plan_id,
      version
    )
);

CREATE INDEX idx_commercial_plan_versions_plan
  ON commercial_plan_versions(plan_id);

CREATE INDEX idx_commercial_plan_versions_effective
  ON commercial_plan_versions(
    plan_id,
    effective_from DESC
  );


CREATE TABLE commercial_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  plan_version_id UUID NOT NULL
    REFERENCES commercial_plan_versions(id)
    ON DELETE RESTRICT,

  currency TEXT NOT NULL,

  billing_interval TEXT NOT NULL
    CHECK (
      billing_interval IN (
        'monthly',
        'yearly'
      )
    ),

  amount_minor BIGINT NOT NULL
    CHECK (amount_minor >= 0),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT commercial_prices_currency_valid
    CHECK (
      currency ~ '^[A-Z]{3}$'
    ),

  CONSTRAINT commercial_prices_unique_version_interval
    UNIQUE (
      plan_version_id,
      billing_interval
    )
);

CREATE INDEX idx_commercial_prices_plan_version
  ON commercial_prices(plan_version_id);


ALTER TABLE commercial_plan_versions
  ADD CONSTRAINT commercial_plan_versions_price_fk
  FOREIGN KEY (price_id)
  REFERENCES commercial_prices(id)
  ON DELETE RESTRICT;


CREATE TABLE commercial_entitlements (
  key TEXT PRIMARY KEY,

  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  CONSTRAINT commercial_entitlements_key_not_empty
    CHECK (BTRIM(key) <> ''),

  CONSTRAINT commercial_entitlements_name_not_empty
    CHECK (BTRIM(name) <> '')
);


CREATE TABLE commercial_usage_allowances (
  key TEXT PRIMARY KEY,

  metric TEXT NOT NULL,
  unit TEXT NOT NULL,

  included_quantity NUMERIC(20, 6) NOT NULL
    CHECK (included_quantity >= 0),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  CONSTRAINT commercial_usage_allowances_key_not_empty
    CHECK (BTRIM(key) <> ''),

  CONSTRAINT commercial_usage_allowances_metric_not_empty
    CHECK (BTRIM(metric) <> ''),

  CONSTRAINT commercial_usage_allowances_unit_not_empty
    CHECK (BTRIM(unit) <> '')
);


CREATE TABLE commercial_plan_entitlements (
  plan_version_id UUID NOT NULL
    REFERENCES commercial_plan_versions(id)
    ON DELETE CASCADE,

  entitlement_key TEXT NOT NULL
    REFERENCES commercial_entitlements(key)
    ON DELETE RESTRICT,

  PRIMARY KEY (
    plan_version_id,
    entitlement_key
  )
);

CREATE INDEX idx_commercial_plan_entitlements_entitlement
  ON commercial_plan_entitlements(
    entitlement_key
  );


CREATE TABLE commercial_plan_allowances (
  plan_version_id UUID NOT NULL
    REFERENCES commercial_plan_versions(id)
    ON DELETE CASCADE,

  allowance_key TEXT NOT NULL
    REFERENCES commercial_usage_allowances(key)
    ON DELETE RESTRICT,

  PRIMARY KEY (
    plan_version_id,
    allowance_key
  )
);

CREATE INDEX idx_commercial_plan_allowances_allowance
  ON commercial_plan_allowances(
    allowance_key
  );
