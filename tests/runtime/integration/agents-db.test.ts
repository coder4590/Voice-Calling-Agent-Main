import { describe, expect, it } from "vitest";
import { db } from "../../../src/db/postgres/client";
import {
  createAgent,
  findAgent,
  listAgents,
  updateAgent,
} from "../../../src/control-plane/agents/service";

const validConfiguration = {
  business_name: "Test Restaurant",
  language: "roman_urdu",
  voice: "Kore",
};

describe("Agents database", () => {
  it("can create and read an agent for an organization", async () => {
    const slug = `agent-test-org-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Agent Test Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Test Order Agent",
        description: "Test restaurant order agent",
        configuration: validConfiguration,
      });

      expect(agent.id).toBeDefined();
      expect(agent.organizationId).toBe(organizationId);
      expect(agent.agentTypeKey).toBe("restaurant_order");
      expect(agent.agentTypeVersion).toBe(1);
      expect(agent.name).toBe("Test Order Agent");
      expect(agent.status).toBe("draft");
      expect(agent.configuration).toEqual(validConfiguration);

      const found = await findAgent(organizationId, agent.id);

      expect(found).not.toBeNull();
      expect(found?.id).toBe(agent.id);
      expect(found?.organizationId).toBe(organizationId);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("lists only agents belonging to the requested organization", async () => {
    const timestamp = Date.now();

    const firstOrganizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Agent Organization One",
        `agent-org-one-${timestamp}`,
        "voice-ai",
      ]
    );

    const secondOrganizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Agent Organization Two",
        `agent-org-two-${timestamp}`,
        "voice-ai",
      ]
    );

    const organizationOneId = firstOrganizationResult.rows[0].id;
    const organizationTwoId = secondOrganizationResult.rows[0].id;

    try {
      const agentOne = await createAgent({
        organizationId: organizationOneId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Organization One Agent",
        configuration: validConfiguration,
      });

      const agentTwo = await createAgent({
        organizationId: organizationTwoId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Organization Two Agent",
        configuration: validConfiguration,
      });

      const organizationOneAgents = await listAgents(
        organizationOneId
      );

      expect(
        organizationOneAgents.some(
          (agent) => agent.id === agentOne.id
        )
      ).toBe(true);

      expect(
        organizationOneAgents.some(
          (agent) => agent.id === agentTwo.id
        )
      ).toBe(false);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationOneId]
      );

      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationTwoId]
      );
    }
  });

  it("cannot read an agent through another organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Agent Owner Organization",
        `agent-owner-${timestamp}`,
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
        "Other Organization",
        `agent-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId = ownerResult.rows[0].id;
    const otherOrganizationId = otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId: ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Protected Agent",
        configuration: validConfiguration,
      });

      const result = await findAgent(
        otherOrganizationId,
        agent.id
      );

      expect(result).toBeNull();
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

  it("cannot update an agent through another organization", async () => {
    const timestamp = Date.now();

    const ownerResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      [
        "Update Owner Organization",
        `agent-update-owner-${timestamp}`,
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
        "Update Other Organization",
        `agent-update-other-${timestamp}`,
        "voice-ai",
      ]
    );

    const ownerOrganizationId = ownerResult.rows[0].id;
    const otherOrganizationId = otherResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId: ownerOrganizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Original Agent",
        configuration: validConfiguration,
      });

      const updated = await updateAgent(
        otherOrganizationId,
        agent.id,
        {
          name: "Unauthorized Update",
        }
      );

      expect(updated).toBeNull();

      const original = await findAgent(
        ownerOrganizationId,
        agent.id
      );

      expect(original?.name).toBe("Original Agent");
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

  it("can update its own agent", async () => {
    const slug = `agent-update-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Agent Update Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Before Update",
        configuration: validConfiguration,
      });

      const updated = await updateAgent(
        organizationId,
        agent.id,
        {
          name: "After Update",
          description: "Updated description",
          configuration: {
            business_name: "Updated Restaurant",
            language: "roman_urdu",
            voice: "Kore",
          },
        }
      );

      expect(updated).not.toBeNull();
      expect(updated?.name).toBe("After Update");
      expect(updated?.description).toBe("Updated description");
      expect(updated?.configuration).toEqual({
        business_name: "Updated Restaurant",
        language: "roman_urdu",
        voice: "Kore",
      });
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("creates an agent with a valid agent type", async () => {
    const slug = `valid-type-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Valid Agent Type Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Valid Agent",
        configuration: validConfiguration,
      });

      expect(agent.agentTypeKey).toBe("restaurant_order");
      expect(agent.agentTypeVersion).toBe(1);
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an unknown agent type", async () => {
    const slug = `invalid-type-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Invalid Agent Type Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      await expect(
        createAgent({
          organizationId,
          agentTypeKey: "does_not_exist",
          agentTypeVersion: 999,
          name: "Invalid Agent",
          configuration: validConfiguration,
        })
      ).rejects.toThrow(
        "Unknown agent type: does_not_exist:v999"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an agent with a missing required configuration field", async () => {
    const slug = `missing-config-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Missing Config Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      await expect(
        createAgent({
          organizationId,
          agentTypeKey: "restaurant_order",
          agentTypeVersion: 1,
          name: "Invalid Agent",
          configuration: {
            business_name: "Test Restaurant",
            language: "roman_urdu",
          },
        })
      ).rejects.toThrow(
        "Required configuration field is missing: voice"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });

  it("rejects an agent with an unknown configuration field", async () => {
    const slug = `unknown-config-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Unknown Config Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      await expect(
        createAgent({
          organizationId,
          agentTypeKey: "restaurant_order",
          agentTypeVersion: 1,
          name: "Invalid Agent",
          configuration: {
            business_name: "Test Restaurant",
            language: "roman_urdu",
            voice: "Kore",
            system_prompt: "override",
          },
        })
      ).rejects.toThrow(
        "Unknown configuration field: system_prompt"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
    it("enforces the agent lifecycle transition policy", async () => {
    const slug = `agent-lifecycle-${Date.now()}`;

    const organizationResult = await db.query(
      `
      INSERT INTO organizations (name, slug, industry)
      VALUES ($1, $2, $3)
      RETURNING id
      `,
      ["Agent Lifecycle Organization", slug, "voice-ai"]
    );

    const organizationId = organizationResult.rows[0].id;

    try {
      const agent = await createAgent({
        organizationId,
        agentTypeKey: "restaurant_order",
        agentTypeVersion: 1,
        name: "Lifecycle Agent",
        configuration: validConfiguration,
      });

      expect(agent.status).toBe("draft");

      const activated = await updateAgent(
        organizationId,
        agent.id,
        { status: "active" }
      );

      expect(activated?.status).toBe("active");

      const paused = await updateAgent(
        organizationId,
        agent.id,
        { status: "paused" }
      );

      expect(paused?.status).toBe("paused");

      const resumed = await updateAgent(
        organizationId,
        agent.id,
        { status: "active" }
      );

      expect(resumed?.status).toBe("active");

      const archived = await updateAgent(
        organizationId,
        agent.id,
        { status: "archived" }
      );

      expect(archived?.status).toBe("archived");

      await expect(
        updateAgent(
          organizationId,
          agent.id,
          { status: "active" }
        )
      ).rejects.toThrow(
        "Invalid agent status transition: archived -> active"
      );
    } finally {
      await db.query(
        "DELETE FROM organizations WHERE id = $1",
        [organizationId]
      );
    }
  });
});