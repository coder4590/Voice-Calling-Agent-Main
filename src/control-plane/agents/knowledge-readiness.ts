import { db } from "../../db/postgres/client";

export type AgentKnowledgeReadiness = {
  ready: boolean;
  knowledgeBaseId: string | null;
  knowledgeBaseName: string | null;
  sourceCount: number;
  readySourceCount: number;
  documentCount: number;
  readyDocumentCount: number;
  issues: string[];
};

export async function checkAgentKnowledgeReadiness(
  organizationId: string,
  agent: {
    id: string;
    configuration: Record<string, unknown>;
  },
): Promise<AgentKnowledgeReadiness> {
  const enabledCapabilities =
    Array.isArray(agent.configuration?.enabled_capabilities)
      ? agent.configuration.enabled_capabilities
      : [];

  const knowledgeSearchEnabled =
    enabledCapabilities.includes("knowledge.search");

  const knowledgeBaseId =
    typeof agent.configuration?.knowledgeBaseId === "string"
      ? agent.configuration.knowledgeBaseId
      : null;

  if (!knowledgeSearchEnabled) {
    return {
      ready: true,
      knowledgeBaseId: null,
      knowledgeBaseName: null,
      sourceCount: 0,
      readySourceCount: 0,
      documentCount: 0,
      readyDocumentCount: 0,
      issues: [],
    };
  }

  if (!knowledgeBaseId) {
    return {
      ready: false,
      knowledgeBaseId: null,
      knowledgeBaseName: null,
      sourceCount: 0,
      readySourceCount: 0,
      documentCount: 0,
      readyDocumentCount: 0,
      issues: ["Connect a knowledge base to this Agent."],
    };
  }

  const baseResult = await db.query(
    `
      SELECT id, name
      FROM knowledge_bases
      WHERE organization_id = $1
        AND id = $2
        AND status = 'active'
      LIMIT 1
    `,
    [organizationId, knowledgeBaseId],
  );

  if (baseResult.rows.length === 0) {
    return {
      ready: false,
      knowledgeBaseId,
      knowledgeBaseName: null,
      sourceCount: 0,
      readySourceCount: 0,
      documentCount: 0,
      readyDocumentCount: 0,
      issues: ["The connected knowledge base does not exist or is inactive."],
    };
  }

  const counts = await db.query(
    `
      SELECT
        (SELECT COUNT(*)
         FROM knowledge_sources
         WHERE organization_id = $1
           AND knowledge_base_id = $2
           AND status <> 'archived') AS source_count,

        (SELECT COUNT(*)
         FROM knowledge_sources
         WHERE organization_id = $1
           AND knowledge_base_id = $2
           AND status = 'ready') AS ready_source_count,

        (SELECT COUNT(*)
         FROM knowledge_documents
         WHERE organization_id = $1
           AND knowledge_base_id = $2
           AND status <> 'archived') AS document_count,

        (SELECT COUNT(*)
         FROM knowledge_documents
         WHERE organization_id = $1
           AND knowledge_base_id = $2
           AND status = 'ready') AS ready_document_count
    `,
    [organizationId, knowledgeBaseId],
  );

  const row = counts.rows[0];

  const sourceCount = Number(row.source_count);
  const readySourceCount = Number(row.ready_source_count);
  const documentCount = Number(row.document_count);
  const readyDocumentCount = Number(row.ready_document_count);

  const issues: string[] = [];

  if (sourceCount === 0) {
    issues.push("Add at least one knowledge source.");
  }

  if (sourceCount > 0 && readySourceCount === 0) {
    issues.push("At least one knowledge source must be ready.");
  }

  if (documentCount === 0) {
    issues.push("Add at least one knowledge document.");
  }

  if (documentCount > 0 && readyDocumentCount === 0) {
    issues.push("At least one knowledge document must be ready.");
  }

  return {
    ready: issues.length === 0,
    knowledgeBaseId,
    knowledgeBaseName: baseResult.rows[0].name,
    sourceCount,
    readySourceCount,
    documentCount,
    readyDocumentCount,
    issues,
  };
}
