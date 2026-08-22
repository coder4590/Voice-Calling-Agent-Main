-- ============================================================
-- Knowledge Foundation
-- 6A.1 — Knowledge Bases / Sources / Documents
-- ============================================================

CREATE TABLE knowledge_bases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,

  status TEXT NOT NULL DEFAULT 'active'
    CHECK (
      status IN (
        'active',
        'archived'
      )
    ),

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT knowledge_bases_organization_key_unique
    UNIQUE (
      organization_id,
      key
    )
);

CREATE INDEX idx_knowledge_bases_organization
  ON knowledge_bases (
    organization_id,
    status,
    updated_at DESC
  );


CREATE TABLE knowledge_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  knowledge_base_id UUID NOT NULL
    REFERENCES knowledge_bases(id)
    ON DELETE RESTRICT,

  source_type TEXT NOT NULL
    CHECK (
      source_type IN (
        'text',
        'url',
        'file',
        'structured'
      )
    ),

  name TEXT NOT NULL,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'processing',
        'ready',
        'failed',
        'archived'
      )
    ),

  external_key TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT knowledge_sources_organization_base_consistency
    UNIQUE (
      organization_id,
      id
    )
);

CREATE INDEX idx_knowledge_sources_organization_base
  ON knowledge_sources (
    organization_id,
    knowledge_base_id,
    status,
    updated_at DESC
  );


CREATE TABLE knowledge_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  knowledge_base_id UUID NOT NULL
    REFERENCES knowledge_bases(id)
    ON DELETE RESTRICT,

  source_id UUID NOT NULL
    REFERENCES knowledge_sources(id)
    ON DELETE RESTRICT,

  title TEXT NOT NULL,

  mime_type TEXT,

  content_text TEXT,

  checksum TEXT,

  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'processing',
        'ready',
        'failed',
        'archived'
      )
    ),

  error_message TEXT,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_knowledge_documents_organization_base
  ON knowledge_documents (
    organization_id,
    knowledge_base_id,
    status,
    updated_at DESC
  );

CREATE INDEX idx_knowledge_documents_source
  ON knowledge_documents (
    organization_id,
    source_id,
    created_at DESC
  );
