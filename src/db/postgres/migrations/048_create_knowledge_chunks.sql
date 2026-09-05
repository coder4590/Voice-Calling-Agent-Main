-- ============================================================
-- Knowledge Chunks
-- 6A.2 — Chunked knowledge ready for retrieval
-- ============================================================

CREATE TABLE knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  organization_id UUID NOT NULL
    REFERENCES organizations(id)
    ON DELETE RESTRICT,

  knowledge_base_id UUID NOT NULL
    REFERENCES knowledge_bases(id)
    ON DELETE RESTRICT,

  document_id UUID NOT NULL
    REFERENCES knowledge_documents(id)
    ON DELETE RESTRICT,

  chunk_index INTEGER NOT NULL,
  content_text TEXT NOT NULL,

  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT knowledge_chunks_document_index_unique
    UNIQUE (
      document_id,
      chunk_index
    )
);

CREATE INDEX idx_knowledge_chunks_organization_base
  ON knowledge_chunks (
    organization_id,
    knowledge_base_id,
    document_id,
    chunk_index
  );

CREATE INDEX idx_knowledge_chunks_document
  ON knowledge_chunks (
    organization_id,
    document_id,
    chunk_index
  );
