import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import {
  createKnowledgeBase,
  createKnowledgeDocument,
  createKnowledgeSource,
  getKnowledgeBase,
  listKnowledgeBasesForOrganization,
  listKnowledgeDocuments,
  listKnowledgeSources,
} from "../../../src/control-plane/knowledge/service";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

describe(
  "Knowledge foundation",
  () => {
    let organizationA = "";
    let organizationB = "";
    let knowledgeBaseA = "";
    let sourceA = "";
    let documentA = "";

    beforeAll(async () => {
      await runPostgresMigrations();

      const organizations =
        await db.query<{
          id: string;
          slug: string;
        }>(
          `
            INSERT INTO organizations (
              name,
              slug,
              industry
            )
            VALUES
              ($1, $2, $3),
              ($4, $5, $6)
            RETURNING id, slug
          `,
          [
            "Knowledge Tenant A",
            `knowledge-tenant-a-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "restaurant",
            "Knowledge Tenant B",
            `knowledge-tenant-b-${Date.now()}-${Math.random()
              .toString(36)
              .slice(2, 8)}`,
            "restaurant",
          ]
        );

      organizationA =
        organizations.rows.find((row) =>
          row.slug.startsWith("knowledge-tenant-a-")
        )?.id ?? "";

      organizationB =
        organizations.rows.find((row) =>
          row.slug.startsWith("knowledge-tenant-b-")
        )?.id ?? "";

      if (!organizationA || !organizationB) {
        throw new Error(
          "Knowledge tenant organizations were not created"
        );
      }
    });

    afterAll(async () => {
      if (organizationA) {
        await db.query(
          `
            DELETE FROM knowledge_documents
            WHERE organization_id = $1
          `,
          [organizationA]
        );

        await db.query(
          `
            DELETE FROM knowledge_sources
            WHERE organization_id = $1
          `,
          [organizationA]
        );

        await db.query(
          `
            DELETE FROM knowledge_bases
            WHERE organization_id = $1
          `,
          [organizationA]
        );
      }

      if (organizationB) {
        await db.query(
          `
            DELETE FROM knowledge_documents
            WHERE organization_id = $1
          `,
          [organizationB]
        );

        await db.query(
          `
            DELETE FROM knowledge_sources
            WHERE organization_id = $1
          `,
          [organizationB]
        );

        await db.query(
          `
            DELETE FROM knowledge_bases
            WHERE organization_id = $1
          `,
          [organizationB]
        );
      }

      if (organizationA || organizationB) {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = ANY($1::uuid[])
          `,
          [
            [
              organizationA,
              organizationB,
            ].filter(Boolean),
          ]
        );
      }
    });

    it(
      "creates and lists a tenant-scoped knowledge base",
      async () => {
        const created =
          await createKnowledgeBase({
            organizationId: organizationA,
            key: `restaurant-${Date.now()}`,
            name: "Restaurant Knowledge",
            description:
              "Business knowledge for the restaurant agent",
          });

        knowledgeBaseA = created.id;

        expect(created.organizationId).toBe(
          organizationA
        );
        expect(created.status).toBe(
          "active"
        );

        const listed =
          await listKnowledgeBasesForOrganization(
            organizationA
          );

        expect(
          listed.some(
            (item) =>
              item.id === created.id
          )
        ).toBe(true);
      }
    );

    it(
      "does not expose another tenant's knowledge base",
      async () => {
        const result =
          await getKnowledgeBase(
            organizationB,
            knowledgeBaseA
          );

        expect(result).toBeNull();

        const otherTenantList =
          await listKnowledgeBasesForOrganization(
            organizationB
          );

        expect(
          otherTenantList.some(
            (item) =>
              item.id === knowledgeBaseA
          )
        ).toBe(false);
      }
    );

    it(
      "creates a source only inside its tenant-owned knowledge base",
      async () => {
        const source =
          await createKnowledgeSource({
            organizationId: organizationA,
            knowledgeBaseId: knowledgeBaseA,
            sourceType: "text",
            name: "Restaurant FAQ",
          });

        sourceA = source.id;

        expect(
          source.organizationId
        ).toBe(organizationA);

        const sources =
          await listKnowledgeSources(
            organizationA,
            knowledgeBaseA
          );

        expect(
          sources.some(
            (item) =>
              item.id === source.id
          )
        ).toBe(true);

        await expect(
          createKnowledgeSource({
            organizationId: organizationB,
            knowledgeBaseId: knowledgeBaseA,
            sourceType: "text",
            name: "Cross Tenant Attempt",
          })
        ).rejects.toThrow(
          "Knowledge base not found"
        );
      }
    );

    it(
      "creates and lists a document under its source",
      async () => {
        const document =
          await createKnowledgeDocument({
            organizationId: organizationA,
            knowledgeBaseId: knowledgeBaseA,
            sourceId: sourceA,
            title: "Delivery FAQ",
            mimeType: "text/plain",
            contentText:
              "Delivery is available within 8 km.",
          });

        documentA = document.id;

        expect(
          document.organizationId
        ).toBe(organizationA);

        expect(
          document.knowledgeBaseId
        ).toBe(knowledgeBaseA);

        const documents =
          await listKnowledgeDocuments(
            organizationA,
            knowledgeBaseA
          );

        expect(
          documents.some(
            (item) =>
              item.id === documentA
          )
        ).toBe(true);
      }
    );

    it(
      "rejects cross-tenant document access at the service boundary",
      async () => {
        await expect(
          createKnowledgeDocument({
            organizationId: organizationB,
            knowledgeBaseId: knowledgeBaseA,
            sourceId: sourceA,
            title: "Cross Tenant Document",
            contentText: "should never be inserted",
          })
        ).rejects.toThrow(
          "Knowledge source not found"
        );

        const row =
          await db.query<{ count: string }>(
            `
              SELECT COUNT(*)::text AS count
              FROM knowledge_documents
              WHERE id = $1
                AND organization_id = $2
            `,
            [
              documentA,
              organizationB,
            ]
          );

        expect(
          row.rows[0]?.count
        ).toBe("0");
      }
    );
  }
);
