export type KnowledgeBaseStatus =
  | "active"
  | "archived";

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
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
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
  createdAt: Date;
  updatedAt: Date;
};
