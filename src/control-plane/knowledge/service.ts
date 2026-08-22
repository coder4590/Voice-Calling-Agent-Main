import { db } from "../../db/postgres/client";

import type {
  KnowledgeBase,
  KnowledgeBaseStatus,
  KnowledgeDocument,
  KnowledgeProcessingStatus,
  KnowledgeSource,
  KnowledgeSourceType,
} from "./types";

function normalizeRequired(value: string, field: string): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new Error(`${field} is required`);
  }

  return normalized;
}

function normalizeOptional(value?: string | null): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export async function createKnowledgeBase(input: {
  organizationId: string;
  key: string;
  name: string;
  description?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<KnowledgeBase> {
  const organizationId =
    normalizeRequired(
      input.organizationId,
      "organizationId"
    );

  const key =
    normalizeRequired(
      input.key,
      "key"
    );

  const name =
    normalizeRequired(
      input.name,
      "name"
    );

  const result =
    await db.query<KnowledgeBase>(
      `
        INSERT INTO knowledge_bases (
          organization_id,
          key,
          name,
          description,
          metadata
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          id,
          organization_id AS "organizationId",
          key,
          name,
          description,
          status,
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
      `,
      [
        organizationId,
        key,
        name,
        normalizeOptional(input.description),
        input.metadata ?? {},
      ]
    );

  return result.rows[0];
}

export async function getKnowledgeBase(
  organizationId: string,
  knowledgeBaseId: string
): Promise<KnowledgeBase | null> {
  const result =
    await db.query<KnowledgeBase>(
      `
        SELECT
          id,
          organization_id AS "organizationId",
          key,
          name,
          description,
          status,
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM knowledge_bases
        WHERE organization_id = $1
          AND id = $2
        LIMIT 1
      `,
      [
        organizationId,
        knowledgeBaseId,
      ]
    );

  return result.rows[0] ?? null;
}

export async function listKnowledgeBasesForOrganization(
  organizationId: string,
  status?: KnowledgeBaseStatus
): Promise<KnowledgeBase[]> {
  const params: unknown[] = [organizationId];

  let statusClause = "";

  if (status) {
    params.push(status);
    statusClause = `AND status = $${params.length}`;
  }

  const result =
    await db.query<KnowledgeBase>(
      `
        SELECT
          id,
          organization_id AS "organizationId",
          key,
          name,
          description,
          status,
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM knowledge_bases
        WHERE organization_id = $1
          ${statusClause}
        ORDER BY updated_at DESC, created_at DESC
      `,
      params
    );

  return result.rows;
}

export async function createKnowledgeSource(input: {
  organizationId: string;
  knowledgeBaseId: string;
  sourceType: KnowledgeSourceType;
  name: string;
  externalKey?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<KnowledgeSource> {
  const organizationId =
    normalizeRequired(
      input.organizationId,
      "organizationId"
    );

  const knowledgeBaseId =
    normalizeRequired(
      input.knowledgeBaseId,
      "knowledgeBaseId"
    );

  const name =
    normalizeRequired(
      input.name,
      "name"
    );

  const base =
    await getKnowledgeBase(
      organizationId,
      knowledgeBaseId
    );

  if (!base) {
    throw new Error(
      "Knowledge base not found"
    );
  }

  const result =
    await db.query<KnowledgeSource>(
      `
        INSERT INTO knowledge_sources (
          organization_id,
          knowledge_base_id,
          source_type,
          name,
          external_key,
          metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
          id,
          organization_id AS "organizationId",
          knowledge_base_id AS "knowledgeBaseId",
          source_type AS "sourceType",
          name,
          status,
          external_key AS "externalKey",
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
      `,
      [
        organizationId,
        knowledgeBaseId,
        input.sourceType,
        name,
        normalizeOptional(input.externalKey),
        input.metadata ?? {},
      ]
    );

  return result.rows[0];
}

export async function listKnowledgeSources(
  organizationId: string,
  knowledgeBaseId: string,
  status?: KnowledgeProcessingStatus
): Promise<KnowledgeSource[]> {
  const params: unknown[] = [
    organizationId,
    knowledgeBaseId,
  ];

  let statusClause = "";

  if (status) {
    params.push(status);
    statusClause = `AND status = $${params.length}`;
  }

  const result =
    await db.query<KnowledgeSource>(
      `
        SELECT
          id,
          organization_id AS "organizationId",
          knowledge_base_id AS "knowledgeBaseId",
          source_type AS "sourceType",
          name,
          status,
          external_key AS "externalKey",
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM knowledge_sources
        WHERE organization_id = $1
          AND knowledge_base_id = $2
          ${statusClause}
        ORDER BY updated_at DESC, created_at DESC
      `,
      params
    );

  return result.rows;
}

export async function createKnowledgeDocument(input: {
  organizationId: string;
  knowledgeBaseId: string;
  sourceId: string;
  title: string;
  mimeType?: string | null;
  contentText?: string | null;
  checksum?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<KnowledgeDocument> {
  const organizationId =
    normalizeRequired(
      input.organizationId,
      "organizationId"
    );

  const knowledgeBaseId =
    normalizeRequired(
      input.knowledgeBaseId,
      "knowledgeBaseId"
    );

  const sourceId =
    normalizeRequired(
      input.sourceId,
      "sourceId"
    );

  const title =
    normalizeRequired(
      input.title,
      "title"
    );

  const sourceResult =
    await db.query<{
      id: string;
    }>(
      `
        SELECT id
        FROM knowledge_sources
        WHERE id = $1
          AND organization_id = $2
          AND knowledge_base_id = $3
        LIMIT 1
      `,
      [
        sourceId,
        organizationId,
        knowledgeBaseId,
      ]
    );

  if (!sourceResult.rows[0]) {
    throw new Error(
      "Knowledge source not found"
    );
  }

  const result =
    await db.query<KnowledgeDocument>(
      `
        INSERT INTO knowledge_documents (
          organization_id,
          knowledge_base_id,
          source_id,
          title,
          mime_type,
          content_text,
          checksum,
          metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING
          id,
          organization_id AS "organizationId",
          knowledge_base_id AS "knowledgeBaseId",
          source_id AS "sourceId",
          title,
          mime_type AS "mimeType",
          content_text AS "contentText",
          checksum,
          status,
          error_message AS "errorMessage",
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
      `,
      [
        organizationId,
        knowledgeBaseId,
        sourceId,
        title,
        normalizeOptional(input.mimeType),
        input.contentText ?? null,
        normalizeOptional(input.checksum),
        input.metadata ?? {},
      ]
    );

  return result.rows[0];
}

export async function listKnowledgeDocuments(
  organizationId: string,
  knowledgeBaseId: string,
  status?: KnowledgeProcessingStatus
): Promise<KnowledgeDocument[]> {
  const params: unknown[] = [
    organizationId,
    knowledgeBaseId,
  ];

  let statusClause = "";

  if (status) {
    params.push(status);
    statusClause = `AND status = $${params.length}`;
  }

  const result =
    await db.query<KnowledgeDocument>(
      `
        SELECT
          id,
          organization_id AS "organizationId",
          knowledge_base_id AS "knowledgeBaseId",
          source_id AS "sourceId",
          title,
          mime_type AS "mimeType",
          content_text AS "contentText",
          checksum,
          status,
          error_message AS "errorMessage",
          metadata,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM knowledge_documents
        WHERE organization_id = $1
          AND knowledge_base_id = $2
          ${statusClause}
        ORDER BY updated_at DESC, created_at DESC
      `,
      params
    );

  return result.rows;
}
