import { describe, expect, it } from "vitest";
import {
  findAgentType,
  listAgentTypes,
} from "../../../src/control-plane/agent-types/service";

describe("Agent Type service", () => {
  it("lists active agent types", () => {
    const agentTypes = listAgentTypes();

    expect(agentTypes.length).toBeGreaterThan(0);
    expect(
      agentTypes.some(
        (agentType) =>
          agentType.key === "restaurant_order" &&
          agentType.version === 1
      )
    ).toBe(true);
  });

  it("finds an agent type by key and version", () => {
    const agentType = findAgentType("restaurant_order", 1);

    expect(agentType).not.toBeNull();
    expect(agentType?.name).toBe("Restaurant Order Agent");
    expect(agentType?.status).toBe("active");
  });

  it("returns null for an unknown agent type", () => {
    const agentType = findAgentType("does_not_exist", 1);

    expect(agentType).toBeNull();
  });

  it("returns null when the version does not exist", () => {
    const agentType = findAgentType("restaurant_order", 999);

    expect(agentType).toBeNull();
  });
});