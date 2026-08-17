import { describe, expect, it } from "vitest";
import { checkAgentReadiness } from "../../../src/control-plane/agents/readiness";
import type { Agent } from "../../../src/control-plane/agents/types";

function createAgent(
  overrides: Partial<Agent> = {}
): Agent {
  return {
    id: "agent-readiness-test",
    organizationId: "org-readiness-test",
    agentTypeKey: "restaurant_order",
    agentTypeVersion: 1,
    name: "Readiness Test Agent",
    description: null,
    status: "draft",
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

describe("Agent readiness", () => {
  it("reports a valid agent as ready", () => {
    const result = checkAgentReadiness(createAgent());

    expect(result.ready).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("rejects an unknown agent type", () => {
    const result = checkAgentReadiness(
      createAgent({
        agentTypeKey: "does_not_exist",
        agentTypeVersion: 999,
      })
    );

    expect(result.ready).toBe(false);
    expect(result.issues[0]?.code).toBe(
      "AGENT_TYPE_NOT_FOUND"
    );
  });

  it("reports invalid configuration", () => {
    const result = checkAgentReadiness(
      createAgent({
        configuration: {
          business_name: "",
          language: "roman_urdu",
          voice: "Kore",
        },
      })
    );

    expect(result.ready).toBe(false);
    expect(
      result.issues.some(
        (issue) => issue.code === "INVALID_CONFIGURATION"
      )
    ).toBe(true);
  });

  it("does not require the agent itself to be active", () => {
    const result = checkAgentReadiness(
      createAgent({ status: "draft" })
    );

    expect(result.ready).toBe(true);
  });
});