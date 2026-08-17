import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";

import {
  createAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";

import {
  createVoicePreview,
} from "../../../src/control-plane/agents/voice-preview-service";

beforeAll(async () => {
  await runPostgresMigrations();
});

async function createOrganization(
  slug: string
): Promise<string> {
  const result = await db.query(
    `
      INSERT INTO organizations (
        name,
        slug,
        industry
      )
      VALUES ($1, $2, $3)
      RETURNING id
    `,
    [
      `Voice Preview ${slug}`,
      `voice-preview-${slug}-${Date.now()}`,
      "voice-ai",
    ]
  );

  return result.rows[0].id;
}

describe("Voice preview service", () => {
  it("creates a revision-bound preview execution", async () => {
    const organizationId =
      await createOrganization("create");

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Preview Agent",
        configuration: {
          business_name:
            "Preview Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      const preview =
        await createVoicePreview(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      expect(preview.organizationId).toBe(
        organizationId
      );

      expect(preview.agentId).toBe(
        agent.id
      );

      expect(preview.revisionId).toBe(
        revision.id
      );

      expect(preview.provider).toBe(
        "gemini"
      );

      expect(preview.status).toBe(
        "pending"
      );

      expect(
        preview.metadata?.purpose
      ).toBe("voice_preview");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("preserves tenant isolation through the existing execution boundary", async () => {
    const ownerOrganizationId =
      await createOrganization("owner");

    const otherOrganizationId =
      await createOrganization("other");

    try {
      const agent = await createAgent({
        organizationId:
          ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Owner Preview Agent",
        configuration: {
          business_name:
            "Owner Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      await expect(
        createVoicePreview(
          otherOrganizationId,
          agent.id,
          revision.id,
          "gemini"
        )
      ).rejects.toThrow(
        `Revision not found: ${revision.id}`
      );
    } finally {
      await db.query(
        `
          DELETE FROM organizations
          WHERE id IN ($1, $2)
        `,
        [
          ownerOrganizationId,
          otherOrganizationId,
        ]
      );
    }
  });
});
