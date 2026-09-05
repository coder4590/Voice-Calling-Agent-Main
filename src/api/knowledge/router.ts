import express, { type Response } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  createKnowledgeBase,
  createKnowledgeDocument,
  createKnowledgeSource,
  getKnowledgeBase,
  listKnowledgeBasesForOrganization,
  listKnowledgeDocuments,
  listKnowledgeSources,
} from "../../control-plane/knowledge/service";
import { ingestKnowledgeDocument } from "../../control-plane/knowledge/ingestion-service";

export const knowledgeRouter = express.Router();
knowledgeRouter.use(
  requireAuthentication
);

knowledgeRouter.use(
  requireOrganizationAccess
);

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required`);
  return value.trim();
}

function organizationIdFromRequest(
  request: AuthenticatedRequest
): string {
  if (!request.organization?.id) {
    throw new Error(
      "Authenticated organization context is required"
    );
  }

  return request.organization.id;
}

knowledgeRouter.post("/knowledge-bases", async (request: AuthenticatedRequest, response) => {
  try {
    const created = await createKnowledgeBase({
      organizationId: organizationIdFromRequest(request),
      key: requiredString(request.body?.key, "key"),
      name: requiredString(request.body?.name, "name"),
      description: request.body?.description,
      metadata: request.body?.metadata,
    });
    response.status(201).json({ knowledgeBase: created });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to create knowledge base" });
  }
});

knowledgeRouter.get("/knowledge-bases", async (request: AuthenticatedRequest, response) => {
  try {
    const status = typeof request.query.status === "string" ? request.query.status as "active" | "archived" : undefined;
    const knowledgeBases = await listKnowledgeBasesForOrganization(organizationIdFromRequest(request), status);
    response.json({ knowledgeBases });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to list knowledge bases" });
  }
});

knowledgeRouter.get("/knowledge-bases/:knowledgeBaseId", async (request: AuthenticatedRequest, response) => {
  try {
    const knowledgeBase = await getKnowledgeBase(organizationIdFromRequest(request), requiredString(request.params.knowledgeBaseId, "knowledgeBaseId"));
    if (!knowledgeBase) return response.status(404).json({ error: "Knowledge base not found" });
    response.json({ knowledgeBase });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to get knowledge base" });
  }
});

knowledgeRouter.post("/knowledge-bases/:knowledgeBaseId/sources", async (request: AuthenticatedRequest, response) => {
  try {
    const source = await createKnowledgeSource({
      organizationId: organizationIdFromRequest(request),
      knowledgeBaseId: requiredString(request.params.knowledgeBaseId, "knowledgeBaseId"),
      sourceType: requiredString(request.body?.sourceType, "sourceType") as "text" | "url" | "file" | "structured",
      name: requiredString(request.body?.name, "name"),
      externalKey: request.body?.externalKey,
      metadata: request.body?.metadata,
    });
    response.status(201).json({ source });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to create knowledge source" });
  }
});

knowledgeRouter.get("/knowledge-bases/:knowledgeBaseId/sources", async (request: AuthenticatedRequest, response) => {
  try {
    const sources = await listKnowledgeSources(organizationIdFromRequest(request), requiredString(request.params.knowledgeBaseId, "knowledgeBaseId"));
    response.json({ sources });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to list knowledge sources" });
  }
});

knowledgeRouter.post("/knowledge-bases/:knowledgeBaseId/documents", async (request: AuthenticatedRequest, response) => {
  try {
    const document = await createKnowledgeDocument({
      organizationId: organizationIdFromRequest(request),
      knowledgeBaseId: requiredString(request.params.knowledgeBaseId, "knowledgeBaseId"),
      sourceId: requiredString(request.body?.sourceId, "sourceId"),
      title: requiredString(request.body?.title, "title"),
      mimeType: request.body?.mimeType,
      contentText: request.body?.contentText,
      checksum: request.body?.checksum,
      metadata: request.body?.metadata,
    });
    response.status(201).json({ document });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to create knowledge document" });
  }
});

knowledgeRouter.get("/knowledge-bases/:knowledgeBaseId/documents", async (request: AuthenticatedRequest, response) => {
  try {
    const documents = await listKnowledgeDocuments(organizationIdFromRequest(request), requiredString(request.params.knowledgeBaseId, "knowledgeBaseId"));
    response.json({ documents });
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : "Failed to list knowledge documents" });
  }
});

knowledgeRouter.post(
  "/knowledge-bases/:knowledgeBaseId/documents/:documentId/ingest",
  async (
    request: AuthenticatedRequest,
    response: Response,
  ) => {
    try {
      const organizationId =
        organizationIdFromRequest(request);

      const knowledgeBaseId =
        requiredString(
          request.params.knowledgeBaseId,
          "knowledgeBaseId",
        );

      const documentId =
        requiredString(
          request.params.documentId,
          "documentId",
        );

      const document =
        await listKnowledgeDocuments(
          organizationId,
          knowledgeBaseId,
        );

      const exists =
        document.some(
          (item) => item.id === documentId,
        );

      if (!exists) {
        return response
          .status(404)
          .json({
            error: "Knowledge document not found",
          });
      }

      const result =
        await ingestKnowledgeDocument(
          organizationId,
          documentId,
        );

      return response.json({
        ingestion: result,
      });
    } catch (error) {
      return response
        .status(400)
        .json({
          error:
            error instanceof Error
              ? error.message
              : "Failed to ingest knowledge document",
        });
    }
  },
);

