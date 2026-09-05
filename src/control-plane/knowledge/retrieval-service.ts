import { db } from "../../db/postgres/client";
import { createEmbedding } from "./embedding-service";

export type KnowledgeSearchResult = {
  chunkId: string;
  documentId: string;
  knowledgeBaseId: string;
  contentText: string;
  chunkIndex: number;
  similarity: number;
  metadata: Record<string, unknown>;
};

export async function searchKnowledge(
  organizationId: string,
  knowledgeBaseId: string,
  query: string,
  options?: {
    limit?: number;
    minSimilarity?: number;
  },
): Promise<KnowledgeSearchResult[]> {
  const normalizedQuery = query.trim();

  if (!normalizedQuery) {
    return [];
  }

  const limit = Math.min(
    Math.max(options?.limit ?? 5, 1),
    20,
  );

  const minSimilarity =
    options?.minSimilarity ?? 0;

  const embedding = await createEmbedding(
    normalizedQuery,
    "RETRIEVAL_QUERY",
  );

  const vectorLiteral =
    `[${embedding.join(",")}]`;

  const result =
    await db.query<KnowledgeSearchResult>(
      `
        SELECT
          kc.id AS "chunkId",
          kc.document_id AS "documentId",
          kc.knowledge_base_id AS "knowledgeBaseId",
          kc.content_text AS "contentText",
          kc.chunk_index AS "chunkIndex",
          1 - (
            kc.embedding <=> $3::vector
          ) AS similarity,
          kc.metadata
        FROM knowledge_chunks kc
        INNER JOIN knowledge_documents kd
          ON kd.id = kc.document_id
         AND kd.organization_id = kc.organization_id
        WHERE kc.organization_id = $1
          AND kc.knowledge_base_id = $2
          AND kd.status = 'ready'
          AND kc.embedding IS NOT NULL
        ORDER BY
          kc.embedding <=> $3::vector ASC
        LIMIT $4
      `,
      [
        organizationId,
        knowledgeBaseId,
        vectorLiteral,
        limit,
      ],
    );

  return result.rows.filter(
    (row) =>
      Number(row.similarity) >=
      minSimilarity,
  );
}
