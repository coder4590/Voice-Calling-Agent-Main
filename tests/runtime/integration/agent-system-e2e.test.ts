import {
  beforeAll,
  describe,
  expect,
  it,
} from "vitest";

import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  createVoicePreview,
} from "../../../src/control-plane/agents/voice-preview-service";

import {
  resolveVoicePreviewRuntime,
} from "../../../src/control-plane/agents/voice-preview-runtime-service";
import {
  createAgent,
  updateAgent,
} from "../../../src/control-plane/agents/service";

import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";
import {
  createVoiceProfile,
} from "../../../src/control-plane/agents/voice-profile-service";
import {
  checkAgentReadiness,
} from "../../../src/control-plane/agents/readiness";

import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";

import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";

import {
  getDeploymentStaleness,
} from "../../../src/control-plane/agents/stale-deployment-service";

import {
  createTestExecution,
} from "../../../src/control-plane/agents/test-execution-service";

import {
  resolveTestRuntimeAgent,
} from "../../../src/runtime/deployments/test-runtime-resolver";

import {
  resolveRuntimeAgent,
} from "../../../src/runtime/deployments/runtime-resolver";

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
      `Agent System E2E ${slug}`,
      `agent-system-e2e-${slug}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      "voice-ai",
    ]
  );

  return result.rows[0].id;
}

describe("Agent System end-to-end", () => {
  it(
    "preserves the full revision, test, deployment, runtime, and stale boundaries",
    async () => {
      const organizationId =
        await createOrganization("journey");

      try {
        const agent =
          await createAgent({
            organizationId,
            agentTypeKey:
              "restaurant_order",
            agentTypeVersion: 1,
            name:
              "E2E Agent",
            configuration: {
              business_name:
                "E2E Restaurant",
              language:
                "roman_urdu",
              voice:
                "Kore",
            },
          });

        const initialReadiness =
          checkAgentReadiness(
            agent
          );

        expect(
          initialReadiness.ready
        ).toBe(true);

        const voiceProfile =
          await createVoiceProfile({
            organizationId,
            name:
              "Agent System E2E Voice",
            language:
              "ur",
            locale:
              "ur-PK",
            dialect:
              "pakistani",
            script:
              "latin",
            normalization:
              "roman_urdu",
            voice:
              "Kore",
            style:
              "warm",
            speed:
              1,
          });

        const revision =
          await createAgentRevision(
            agent,
            null,
            voiceProfile
          );

        const testExecution =
          await createTestExecution(
            organizationId,
            agent.id,
            revision.id,
            "gemini"
          );

        const testRuntimeAgent =
          await resolveTestRuntimeAgent(
            organizationId,
            testExecution.id
          );

        expect(
          testRuntimeAgent.id
        ).toBe(agent.id);

        expect(
          testRuntimeAgent.revisionId
        ).toBe(revision.id);

        expect(
          testRuntimeAgent.testExecutionId
        ).toBe(testExecution.id);

        expect(
          "deploymentId" in
            testRuntimeAgent
        ).toBe(false);

        const voicePreview =
  await createVoicePreview(
    organizationId,
    agent.id,
    revision.id,
    "gemini"
  );

expect(
  voicePreview.organizationId
).toBe(
  organizationId
);

expect(
  voicePreview.agentId
).toBe(
  agent.id
);

expect(
  voicePreview.revisionId
).toBe(
  revision.id
);

expect(
  voicePreview.provider
).toBe(
  "gemini"
);

expect(
  voicePreview.metadata?.purpose
).toBe(
  "voice_preview"
);

const previewRuntime =
  await resolveVoicePreviewRuntime(
    organizationId,
    voicePreview.id
  );


expect(
  previewRuntime.provider
).toBe(
  "gemini"
);

expect(
  previewRuntime.profile.language
).toBe(
  voiceProfile.language
);

expect(
  previewRuntime.profile.locale
).toBe(
  voiceProfile.locale
);

expect(
  previewRuntime.profile.dialect
).toBe(
  voiceProfile.dialect
);

expect(
  previewRuntime.profile.script
).toBe(
  voiceProfile.script
);

expect(
  previewRuntime.profile.normalization
).toBe(
  voiceProfile.normalization
);

        const deployment =
          await createAgentDeployment(
            revision,
            {
              environment:
                "production",
              provider:
                "gemini",
            }
          );

        await deployAgent(
          organizationId,
          deployment.id
        );

        const runtimeAgent =
          await resolveRuntimeAgent(
            organizationId,
            deployment.id
          );
          expect(
  runtimeAgent.voiceName
).toBe(
  voiceProfile.voice
);

        expect(
          runtimeAgent.id
        ).toBe(deployment.id);

        expect(
          runtimeAgent.revisionId
        ).toBe(revision.id);

        expect(
          runtimeAgent.deploymentId
        ).toBe(deployment.id);

        const updatedAgent =
          await updateAgent(
            organizationId,
            agent.id,
            {
              configuration: {
                business_name:
                  "Updated E2E Restaurant",
                language:
                  "roman_urdu",
                voice:
                  "Kore",
              },
            }
          );

        expect(
          updatedAgent
        ).toBeDefined();

        const latestRevision =
          await createAgentRevision(
            updatedAgent!,
            null,
            voiceProfile
          );

        expect(
          latestRevision.id
        ).not.toBe(
          revision.id
        );

        const staleness =
          await getDeploymentStaleness(
            organizationId,
            deployment.id
          );

        expect(
          staleness
        ).toBeDefined();

        expect(
          staleness!.isStale
        ).toBe(true);

        expect(
          staleness!.deploymentRevisionId
        ).toBe(
          revision.id
        );

        expect(
          staleness!.latestRevisionId
        ).toBe(
          latestRevision.id
        );
      } finally {
        await db.query(
          `
            DELETE FROM organizations
            WHERE id = $1
          `,
          [organizationId]
        );
      }
    }
  );
});
