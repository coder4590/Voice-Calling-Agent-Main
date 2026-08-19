CREATE TABLE outcome_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,

  category TEXT NOT NULL
    CHECK (
      category IN (
        'generic',
        'business'
      )
    ),

  is_system BOOLEAN NOT NULL DEFAULT FALSE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT outcome_definitions_key_not_empty
    CHECK (BTRIM(key) <> ''),

  CONSTRAINT outcome_definitions_name_not_empty
    CHECK (BTRIM(name) <> ''),

  CONSTRAINT outcome_definitions_system_scope_valid
    CHECK (
      (is_system = TRUE AND organization_id IS NULL)
      OR
      (is_system = FALSE AND organization_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX uq_outcome_definitions_system_key
  ON outcome_definitions(key)
  WHERE is_system = TRUE;

CREATE UNIQUE INDEX uq_outcome_definitions_organization_key
  ON outcome_definitions(
    organization_id,
    key
  )
  WHERE is_system = FALSE;

CREATE INDEX idx_outcome_definitions_organization_id
  ON outcome_definitions(organization_id);

CREATE TABLE call_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  call_id UUID NOT NULL UNIQUE
    REFERENCES calls(id)
    ON DELETE CASCADE,

  outcome_definition_id UUID NOT NULL
    REFERENCES outcome_definitions(id)
    ON DELETE RESTRICT,

  source TEXT NOT NULL
    CHECK (
      source IN (
        'automatic',
        'manual',
        'system'
      )
    ),

  confidence NUMERIC(5,4),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT call_outcomes_confidence_valid
    CHECK (
      confidence IS NULL
      OR (
        confidence >= 0
        AND confidence <= 1
      )
    )
);

CREATE INDEX idx_call_outcomes_organization_id
  ON call_outcomes(organization_id);

CREATE INDEX idx_call_outcomes_definition_id
  ON call_outcomes(outcome_definition_id);

CREATE INDEX idx_call_outcomes_organization_created_at
  ON call_outcomes(
    organization_id,
    created_at DESC
  );
