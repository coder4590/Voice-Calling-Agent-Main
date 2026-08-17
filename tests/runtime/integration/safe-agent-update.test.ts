import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import { createAgent } from "../../../src/control-plane/agents/service";
import { createAgentRevision } from "../../../src/control-plane/agents/revision-service";
import { createAgentDeployment } from "../../../src/control-plane/agents/deployment-service";
import { updateAgentAndCreateRevision } from "../../../src/control-plane/agents/update-service";

const validConfiguration = {
  business_name: "Safe Update Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

describe("Safe agent updates", () => {
  it("creates a new revision without mutating an existing deployment snapshot", async () => {
    const slug = `safe-update-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Safe Update Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Safe Update Agent",
        configuration: {
          ...validConfiguration,
          business_tagline: "Safe first revision",
          business_alias: "Safe Update",
          behavior_tone: "warm",
          behavior_response_length: "concise",
          behavior_confirmation_style: "standard",
          greeting_text:
            "Assalam-o-Alaikum, Safe Update mein khush-amdeed!",
        },
      });

      const originalRevision =
        await createAgentRevision(agent, null);

      const deployment =
        await createAgentDeployment(
          originalRevision,
          {
            environment: "production",
            provider: "gemini",
          }
        );

      const result =
        await updateAgentAndCreateRevision(
          organizationId,
          agent.id,
          {
            configuration: {
              business_name:
                "New Safe Update Restaurant",
              language: "roman_urdu",
              voice: "Kore",
            },
          }
        );

      expect(
        result.agent.configuration.business_name
      ).toBe("New Safe Update Restaurant");

      expect(result.revision.revisionNumber).toBe(2);

      expect(
        result.revision.configuration.business_name
      ).toBe("New Safe Update Restaurant");

      const deploymentResult =
        await db.query(
          `
          SELECT configuration, revision_id
          FROM agent_deployments
          WHERE id = $1
          `,
          [deployment.id]
        );

      expect(
        deploymentResult.rows[0].revision_id
      ).toBe(originalRevision.id);

      expect(
        deploymentResult.rows[0].configuration.business_name
      ).toBe("Safe Update Restaurant");

      expect(
        deploymentResult.rows[0].configuration.business_tagline
      ).toBe("Safe first revision");

      expect(
        deploymentResult.rows[0].configuration.behavior_tone
      ).toBe("warm");

      expect(
        deploymentResult.rows[0].configuration.greeting_text
      ).toBe(
        "Assalam-o-Alaikum, Safe Update mein khush-amdeed!"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});