import { describe, expect, it } from "vitest";
import { toRuntimeAgent } from "../../../src/runtime/agents/adapter";
import type { Agent } from "../../../src/control-plane/agents/types";

function createTestAgent(
  overrides: Partial<Agent> = {}
): Agent {
  return {
    id: "agent-test-1",
    organizationId: "org-test-1",
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Test Order Agent",
    description: "Test runtime agent",
    status: "active",
    configuration: {
      business_name: "Test Restaurant",
      language: "roman_urdu",
      voice: "Kore",
    },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

describe("Runtime Agent adapter", () => {
  it("converts an active control-plane agent into a runtime agent", () => {
    const agent = createTestAgent();

    const runtimeAgent = toRuntimeAgent(agent);

    expect(runtimeAgent.id).toBe(agent.id);
    expect(runtimeAgent.organizationId).toBe(agent.organizationId);
    expect(runtimeAgent.agentTypeKey).toBe("restaurant_order");
    expect(runtimeAgent.agentTypeVersion).toBe(1);

    expect(runtimeAgent.name).toBe("Test Order Agent");
    expect(runtimeAgent.voiceName).toBe("Kore");
    expect(runtimeAgent.language).toBe("roman_urdu");
    expect(runtimeAgent.businessName).toBe("Test Restaurant");
    expect(runtimeAgent.status).toBe("active");
        expect(runtimeAgent.capabilities).toEqual([
      "menu.read",
      "inventory.check",
      "order.create",
      "order.update",
      "promotion.apply",
    ]);
  });

  it("maps the optional business description", () => {
    const agent = createTestAgent({
      configuration: {
        business_name: "Test Restaurant",
        business_description: "A family restaurant",
        language: "roman_urdu",
        voice: "Kore",
      },
    });

    const runtimeAgent = toRuntimeAgent(agent);

    expect(runtimeAgent.businessDescription).toBe(
      "A family restaurant"
    );
  });

  it("rejects a paused agent", () => {
    const agent = createTestAgent({
      status: "paused",
    });

    expect(() => toRuntimeAgent(agent)).toThrow(
      `Agent is paused: ${agent.id}`
    );
  });

  it("rejects an archived agent", () => {
    const agent = createTestAgent({
      status: "archived",
    });

    expect(() => toRuntimeAgent(agent)).toThrow(
      `Agent is archived: ${agent.id}`
    );
  });

  it("rejects a draft agent", () => {
    const agent = createTestAgent({
      status: "draft",
    });

    expect(() => toRuntimeAgent(agent)).toThrow(
      `Agent is not active: ${agent.id}`
    );
  });

  it("rejects an unknown agent type", () => {
    const agent = createTestAgent({
      agentTypeKey: "unknown_agent",
      agentTypeVersion: 1,
    });

    expect(() => toRuntimeAgent(agent)).toThrow(
      "Unknown agent type: unknown_agent:v1"
    );
  });

  it("rejects invalid required runtime configuration", () => {
    const agent = createTestAgent({
      configuration: {
        business_name: "",
        language: "roman_urdu",
        voice: "Kore",
      },
    });

    expect(() => toRuntimeAgent(agent)).toThrow(
      "Invalid runtime configuration: business_name is required"
    );
  });

  it("isolates runtime capabilities from the agent type definition", () => {
    const agent = createTestAgent();

    const runtimeAgent = toRuntimeAgent(agent);

    runtimeAgent.capabilities.push("menu.read");

    const secondRuntimeAgent =
      toRuntimeAgent(agent);

    expect(secondRuntimeAgent.capabilities).toEqual([
      "menu.read",
      "inventory.check",
      "order.create",
      "order.update",
      "promotion.apply",
    ]);
  });

});