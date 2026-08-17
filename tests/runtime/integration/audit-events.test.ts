import { beforeAll, describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import { runPostgresMigrations } from "../../../src/db/postgres/migrator";
import {
  createAuditEvent,
  listAuditEvents,
} from "../../../src/control-plane/audit/service";
import { createAgent } from "../../../src/control-plane/agents/service";

const validConfiguration = {
  business_name: "Audit Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

beforeAll(async () => {
  await runPostgresMigrations();
});

describe("Audit events", () => {
  it("creates and reads an organization-scoped audit event", async () => {
    const slug = `audit-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Organization",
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
        name: "Audit Agent",
        configuration: validConfiguration,
      });

      const event = await createAuditEvent({
        organizationId,
        actorUserId: null,
        action: "agent.created",
        agentId: agent.id,
        metadata: {
          source: "test",
        },
      });

      expect(event.id).toBeDefined();
      expect(event.organizationId).toBe(
        organizationId
      );
      expect(event.agentId).toBe(agent.id);
      expect(event.action).toBe(
        "agent.created"
      );
      expect(event.metadata).toEqual({
        source: "test",
      });

      const events = await listAuditEvents(
        organizationId,
        {
          agentId: agent.id,
        }
      );

      expect(events).toHaveLength(1);
      expect(events[0]?.id).toBe(event.id);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("does not expose another organization's audit events", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Owner Organization",
        `audit-owner-${timestamp}`,
        "voice-ai",
      ]
    );

    const otherResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Other Organization",
        `audit-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId =
      ownerResult.rows[0].id;

    const otherOrganizationId =
      otherResult.rows[0].id;

    try {
      const event = await createAuditEvent({
        organizationId: ownerOrganizationId,
        action: "deployment.created",
      });

      const otherEvents =
        await listAuditEvents(
          otherOrganizationId
        );

      expect(otherEvents).toHaveLength(0);

      const ownerEvents =
        await listAuditEvents(
          ownerOrganizationId
        );

      expect(ownerEvents).toHaveLength(1);
      expect(ownerEvents[0]?.id).toBe(
        event.id
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [ownerOrganizationId]
      );

      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [otherOrganizationId]
      );
    }
  });

  it("preserves structured metadata without storing secrets", async () => {
    const slug = `audit-metadata-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Audit Metadata Organization",
        slug,
        "voice-ai",
      ]
    );

    const organizationId =
      organizationResult.rows[0].id;

    try {
      const event = await createAuditEvent({
        organizationId,
        action: "deployment.status.changed",
        metadata: {
          from: "deploying",
          to: "active",
          provider: "gemini",
        },
      });

      expect(event.metadata).toEqual({
        from: "deploying",
        to: "active",
        provider: "gemini",
      });

      expect(
        JSON.stringify(event.metadata)
      ).not.toContain(
        "GEMINI_API_KEY"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});