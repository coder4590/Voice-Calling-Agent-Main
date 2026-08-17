import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";
import {
  createVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";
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

import {
  resolveVoicePreviewRuntime,
} from "../../../src/control-plane/agents/voice-preview-runtime-service";
import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

import {
  resolveRuntimeDeployment,
} from "../../../src/runtime/deployments/resolver";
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
      `Voice Preview Runtime ${slug}`,
      `voice-preview-runtime-${slug}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      "voice-ai",
    ]
  );

  return result.rows[0].id;
}

describe("Voice preview runtime service", () => {
  it("resolves the preview through the canonical language gateway", async () => {
    const organizationId =
      await createOrganization("resolve");

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Preview Runtime Agent",
        configuration: {
          business_name:
            "Preview Runtime Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const voiceProfile =
  await createVoiceProfile({
    organizationId,
    name: "Preview Pakistani Voice",
    language: "ur",
    locale: "ur-PK",
    dialect: "pakistani",
    script: "latin",
    normalization: "roman_urdu",
    voice: "Kore",
    style: "warm",
    speed: 1,
  });

const revision =
  await createAgentRevision(
    agent,
    null,
    voiceProfile
  );

      const execution =
        await createVoicePreview(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      const resolved =
        await resolveVoicePreviewRuntime(
          organizationId,
          execution.id
        );

      expect(
        resolved.provider
      ).toBe("gemini");

      expect(
        resolved.profile.language
      ).toBe("ur");

      expect(
        resolved.profile.locale
      ).toBe("ur-PK");

      expect(
        resolved.profile.dialect
      ).toBe("pakistani");

      expect(
        resolved.profile.script
      ).toBe("latin");

      expect(
        resolved.profile.normalization
      ).toBe("roman_urdu");
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects a non-preview execution", async () => {
    const organizationId =
      await createOrganization("reject");

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Normal Test Agent",
        configuration: {
          business_name:
            "Normal Test Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      const {
        createTestExecution,
      } = await import(
        "../../../src/control-plane/agents/test-execution-service"
      );

      const execution =
        await createTestExecution(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      await expect(
        resolveVoicePreviewRuntime(
          organizationId,
          execution.id
        )
      ).rejects.toThrow(
        `Test execution is not a voice preview: ${execution.id}`
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
    it("rejects a preview revision without a voice profile snapshot", async () => {
    const organizationId =
      await createOrganization("missing-profile");

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Missing Profile Agent",
        configuration: {
          business_name:
            "Missing Profile Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const revision =
        await createAgentRevision(
          agent,
          null
        );

      const {
        createVoicePreview,
      } = await import(
        "../../../src/control-plane/agents/voice-preview-service"
      );

      const execution =
        await createVoicePreview(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      await expect(
        resolveVoicePreviewRuntime(
          organizationId,
          execution.id
        )
      ).rejects.toThrow(
        `Voice preview revision has no voice profile snapshot: ${revision.id}`
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
    it("keeps preview and production language resolution identical", async () => {
    const organizationId =
      await createOrganization("parity");

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Parity Agent",
        configuration: {
          business_name:
            "Parity Restaurant",
          language: "roman_urdu",
          voice: "Kore",
        },
      });

      const voiceProfile =
        await createVoiceProfile({
          organizationId,
          name: "Parity Voice",
          language: "ur",
          locale: "ur-PK",
          dialect: "pakistani",
          script: "latin",
          normalization: "roman_urdu",
          voice: "Kore",
          style: "warm",
          speed: 1,
        });

      const revision =
        await createAgentRevision(
          agent,
          null,
          voiceProfile
        );

      const preview =
        await createVoicePreview(
          organizationId,
          agent.id,
          revision.id,
          "gemini"
        );

      const deployment =
        await createAgentDeployment(
          revision,
          {
            environment: "production",
            provider: "gemini",
          }
        );

      await deployAgent(
        organizationId,
        deployment.id
      );

      const production =
        await resolveRuntimeDeployment(
          organizationId,
          deployment.id
        );

      const previewRuntime =
        await resolveVoicePreviewRuntime(
          organizationId,
          preview.id
        );

      expect(
        previewRuntime.provider
      ).toBe(production.provider);

      expect(
        previewRuntime.profile
      ).toEqual(
        production.languageProfile
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});
