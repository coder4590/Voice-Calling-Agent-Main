import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  createAgent,
} from "../../../src/control-plane/agents/service";
import {
  createAgentRevision,
} from "../../../src/control-plane/agents/revision-service";
import {
  createAgentDeployment,
} from "../../../src/control-plane/agents/deployment-service";
import {
  updateAgentAndCreateRevision,
} from "../../../src/control-plane/agents/update-service";
import {
  deployAgent,
} from "../../../src/control-plane/agents/deployment-orchestrator";
import {
  listAuditEvents,
} from "../../../src/control-plane/audit/service";

const validConfiguration = {
  business_name: "Audit Wiring Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

describe("Audit wiring", () => {
  it("audits agent updates and revision creation", async () => {
    const timestamp = Date.now();

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Wiring Agent Organization",
        `audit-wiring-agent-${timestamp}`,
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
        name: "Audit Wiring Agent",
        configuration: validConfiguration,
      });

      const result =
        await updateAgentAndCreateRevision(
          organizationId,
          agent.id,
          {
            configuration: {
              business_name:
                "Updated Audit Wiring Restaurant",
              language: "roman_urdu",
              voice: "Kore",
            },
          },
          null
        );

      const events =
        await listAuditEvents(
          organizationId,
          {
            agentId: agent.id,
          }
        );

      const updateEvent = events.find(
        (event) =>
          event.action === "agent.updated"
      );

      expect(updateEvent).toBeDefined();

      expect(
        updateEvent?.metadata.changedConfiguration
      ).toBe(true);

      expect(
        updateEvent?.metadata.changedConfigurationFields
      ).toEqual([
        "business_name",
        "language",
        "voice",
      ]);

      expect(
        JSON.stringify(updateEvent?.metadata)
      ).not.toContain(
        "Updated Audit Wiring Restaurant"
      );

      expect(
        JSON.stringify(updateEvent?.metadata)
      ).not.toContain("roman_urdu");

      expect(
        JSON.stringify(updateEvent?.metadata)
      ).not.toContain("Kore");

      expect(
        events.some(
          (event) =>
            event.action ===
            "revision.created"
        )
      ).toBe(true);

      expect(
        events.some(
          (event) =>
            event.revisionId ===
            result.revision.id
        )
      ).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("audits deployment lifecycle actions", async () => {
    const timestamp = Date.now();

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Wiring Deployment Organization",
        `audit-wiring-deploy-${timestamp}`,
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
        name: "Audit Deployment Agent",
        configuration: validConfiguration,
      });

      const revision =
        await createAgentRevision(
          agent,
          null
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
        deployment.id,
        null
      );

      const events =
        await listAuditEvents(
          organizationId,
          {
            deploymentId:
              deployment.id,
          }
        );

      const statusEvents =
        events.filter(
          (event) =>
            event.action ===
            "deployment.status.changed"
        );

      expect(
        statusEvents.length
      ).toBeGreaterThanOrEqual(3);

      expect(
        statusEvents.some(
          (event) =>
            event.metadata.from ===
              "validating" &&
            event.metadata.to ===
              "deploying"
        )
      ).toBe(true);

      expect(
        statusEvents.some(
          (event) =>
            event.metadata.from ===
              "deploying" &&
            event.metadata.to ===
              "active"
        )
      ).toBe(true);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});