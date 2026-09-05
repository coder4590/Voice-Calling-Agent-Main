import { apiFetch } from "./client";

export type KnowledgeBaseStatus = "active" | "archived";
export type KnowledgeSourceType =
  | "text"
  | "url"
  | "file"
  | "structured";
export type KnowledgeProcessingStatus =
  | "pending"
  | "processing"
  | "ready"
  | "failed"
  | "archived";

export type KnowledgeBase = {
  id: string;
  organizationId: string;
  key: string;
  name: string;
  description: string | null;
  status: KnowledgeBaseStatus;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeSource = {
  id: string;
  organizationId: string;
  knowledgeBaseId: string;
  sourceType: KnowledgeSourceType;
  name: string;
  status: KnowledgeProcessingStatus;
  externalKey: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export type KnowledgeDocument = {
  id: string;
  organizationId: string;
  knowledgeBaseId: string;
  sourceId: string;
  title: string;
  mimeType: string | null;
  contentText: string | null;
  checksum: string | null;
  status: KnowledgeProcessingStatus;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export async function listKnowledgeBases(): Promise<KnowledgeBase[]> {
  const result = await apiFetch<{
    knowledgeBases: KnowledgeBase[];
  }>("/api/knowledge/knowledge-bases");

  return result.knowledgeBases;
}

export async function createKnowledgeBase(input: {
  key: string;
  name: string;
  description?: string;
}): Promise<KnowledgeBase> {
  const result = await apiFetch<{
    knowledgeBase: KnowledgeBase;
  }>("/api/knowledge/knowledge-bases", {
    method: "POST",
    body: JSON.stringify(input),
  });

  return result.knowledgeBase;
}

export async function getKnowledgeBase(
  knowledgeBaseId: string,
): Promise<KnowledgeBase> {
  const result = await apiFetch<{
    knowledgeBase: KnowledgeBase;
  }>(
    `/api/knowledge/knowledge-bases/${encodeURIComponent(
      knowledgeBaseId,
    )}`,
  );

  return result.knowledgeBase;
}

export async function listKnowledgeSources(
  knowledgeBaseId: string,
): Promise<KnowledgeSource[]> {
  const result = await apiFetch<{
    sources: KnowledgeSource[];
  }>(
    `/api/knowledge/knowledge-bases/${encodeURIComponent(
      knowledgeBaseId,
    )}/sources`,
  );

  return result.sources;
}

export async function createKnowledgeSource(input: {
  knowledgeBaseId: string;
  sourceType: KnowledgeSourceType;
  name: string;
  externalKey?: string;
}): Promise<KnowledgeSource> {
  const result = await apiFetch<{
    source: KnowledgeSource;
  }>(
    `/api/knowledge/knowledge-bases/${encodeURIComponent(
      input.knowledgeBaseId,
    )}/sources`,
    {
      method: "POST",
      body: JSON.stringify({
        sourceType: input.sourceType,
        name: input.name,
        externalKey: input.externalKey,
      }),
    },
  );

  return result.source;
}

export async function listKnowledgeDocuments(
  knowledgeBaseId: string,
): Promise<KnowledgeDocument[]> {
  const result = await apiFetch<{
    documents: KnowledgeDocument[];
  }>(
    `/api/knowledge/knowledge-bases/${encodeURIComponent(
      knowledgeBaseId,
    )}/documents`,
  );

  return result.documents;
}

export async function createKnowledgeDocument(input: {
  knowledgeBaseId: string;
  sourceId: string;
  title: string;
  mimeType?: string;
  contentText?: string;
}): Promise<KnowledgeDocument> {
  const result = await apiFetch<{
    document: KnowledgeDocument;
  }>(
    `/api/knowledge/knowledge-bases/${encodeURIComponent(
      input.knowledgeBaseId,
    )}/documents`,
    {
      method: "POST",
      body: JSON.stringify({
        sourceId: input.sourceId,
        title: input.title,
        mimeType: input.mimeType,
        contentText: input.contentText,
      }),
    },
  );

  return result.document;
}
