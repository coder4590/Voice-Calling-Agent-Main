CREATE TABLE phone_numbers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE CASCADE,

  provider TEXT NOT NULL,

  provider_resource_id TEXT NOT NULL,

  phone_number TEXT NOT NULL,

  display_name TEXT,

  country_code TEXT,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'active',
        'inactive',
        'pending',
        'failed'
      )
    ),

  direction TEXT NOT NULL DEFAULT 'bidirectional'
    CHECK (
      direction IN (
        'inbound',
        'outbound',
        'bidirectional'
      )
    ),

  assigned_deployment_id UUID
    REFERENCES agent_deployments(id)
    ON DELETE SET NULL,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT phone_numbers_number_not_empty
    CHECK (BTRIM(phone_number) <> ''),

  CONSTRAINT phone_numbers_provider_not_empty
    CHECK (BTRIM(provider) <> ''),

  CONSTRAINT phone_numbers_provider_resource_id_not_empty
    CHECK (BTRIM(provider_resource_id) <> ''),

  CONSTRAINT phone_numbers_country_code_valid
    CHECK (
      country_code IS NULL
      OR (
        BTRIM(country_code) <> ''
        AND country_code ~ '^\+[0-9]{1,4}$'
      )
    )
);

CREATE UNIQUE INDEX uq_phone_numbers_provider_resource
  ON phone_numbers(
    provider,
    provider_resource_id
  );

CREATE UNIQUE INDEX uq_phone_numbers_provider_number
  ON phone_numbers(
    provider,
    phone_number
  );

CREATE INDEX idx_phone_numbers_organization_id
  ON phone_numbers(organization_id);

CREATE INDEX idx_phone_numbers_organization_status
  ON phone_numbers(
    organization_id,
    status
  );

CREATE INDEX idx_phone_numbers_organization_created_at
  ON phone_numbers(
    organization_id,
    created_at DESC
  );

CREATE INDEX idx_phone_numbers_assigned_deployment_id
  ON phone_numbers(
    assigned_deployment_id
  );