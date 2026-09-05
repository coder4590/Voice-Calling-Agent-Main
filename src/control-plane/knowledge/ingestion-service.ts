import { db } from "../../db/postgres/client";
import {
  chunkText,
  createEmbedding,
} from "./embedding-service";

export type KnowledgeIngestionResult = {
  documentId: string;
  chunkCount: number;
  status: "ready";
};

export async function ingestKnowledgeDocument(
  organizationId: string,
  documentId: string,
): Promise<KnowledgeIngestionResult> {
  const documentResult = await db.query<{
    id: string;
    knowledgeBaseId: string;
    contentText: string | null;
    status: string;
  }>(
    `
      SELECT
        id,
        knowledge_base_id AS "knowledgeBaseId",
        content_text AS "contentText",
        status
      FROM knowledge_documents
      WHERE organization_id = $1
        AND id = $2
      LIMIT 1
    `,
    [organizationId, documentId],
  );

  const document = documentResult.rows[0];

  if (!document) {
    throw new Error("Knowledge document not found");
  }

  if (!document.contentText?.trim()) {
    throw new Error(
      "Knowledge document has no content",
    );
  }

  await db.query(
    `
      UPDATE knowledge_documents
      SET
        status = 'processing',
        error_message = NULL,
        updated_at = NOW()
      WHERE organization_id = $1
        AND id = $2
    `,
    [organizationId, documentId],
  );

  try {
    const chunks = chunkText(
      document.contentText,
    );

    if (chunks.length === 0) {
      throw new Error(
        "Knowledge document produced no chunks",
      );
    }

    await db.query(
      `
        DELETE FROM knowledge_chunks
        WHERE organization_id = $1
          AND document_id = $2
      `,
      [organizationId, documentId],
    );

    for (
      let index = 0;
      index < chunks.length;
      index += 1
    ) {
      const contentText = chunks[index];

      const embedding =
        await createEmbedding(
          contentText,
          "RETRIEVAL_DOCUMENT",
        );

      const vectorLiteral =
        `[${embedding.join(",")}]`;

      await db.query(
        `
          INSERT INTO knowledge_chunks (
            organization_id,
            knowledge_base_id,
            document_id,
            chunk_index,
            content_text,
            embedding,
            metadata
          )
          VALUES (
            $1,
            $2,
            $3,
            $4,
            $5,
            $6::vector,
            $7
          )
        `,
        [
          organizationId,
          document.knowledgeBaseId,
          documentId,
          index,
          contentText,
          vectorLiteral,
          {
            embeddingModel:
              "gemini-embedding-001",
            embeddingDimensions: 768,
          },
        ],
      );
    }

    await db.query(
      `
        UPDATE knowledge_documents
        SET
          status = 'ready',
          error_message = NULL,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
      `,
      [organizationId, documentId],
    );

    await db.query(
      `
        UPDATE knowledge_sources
        SET
          status = 'ready',
          updated_at = NOW()
        WHERE organization_id = $1
          AND knowledge_base_id = $2
          AND id = (
            SELECT source_id
            FROM knowledge_documents
            WHERE organization_id = $1
              AND id = $3
          )
      `,
      [
        organizationId,
        document.knowledgeBaseId,
        documentId,
      ],
    );

    return {
      documentId,
      chunkCount: chunks.length,
      status: "ready",
    };
  } catch (error) {
    await db.query(
      `
        UPDATE knowledge_documents
        SET
          status = 'failed',
          error_message = $3,
          updated_at = NOW()
        WHERE organization_id = $1
          AND id = $2
      `,
      [
        organizationId,
        documentId,
        error instanceof Error
          ? error.message
          : String(error),
      ],
    );

    throw error;
  }
}
