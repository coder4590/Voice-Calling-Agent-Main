import { describe, expect, it } from "vitest";
import { RESTAURANT_ORDER_AGENT_V1 } from "../../../src/control-plane/agent-types/catalog";
import type { AgentCapability } from "../../../src/control-plane/agent-types/types";

const CANONICAL_CAPABILITIES: AgentCapability[] = [
  "menu.read",
  "inventory.check",
  "order.create",
  "order.update",
  "promotion.apply",
];

describe("Agent capability model", () => {
  it("defines the canonical capability set", () => {
    expect(RESTAURANT_ORDER_AGENT_V1.capabilities).toEqual(
      CANONICAL_CAPABILITIES
    );
  });

  it("contains no duplicate capabilities", () => {
    expect(
      new Set(RESTAURANT_ORDER_AGENT_V1.capabilities).size
    ).toBe(
      RESTAURANT_ORDER_AGENT_V1.capabilities.length
    );
  });

  it("uses only canonical capabilities in the active agent type", () => {
    const canonical = new Set(CANONICAL_CAPABILITIES);

    for (const capability of RESTAURANT_ORDER_AGENT_V1.capabilities) {
      expect(canonical.has(capability)).toBe(true);
    }
  });

  it("keeps the capability model aligned with runtime capability enforcement", async () => {
    const { getAllowedRuntimeToolNames } =
      await import("../../../src/runtime/agents/capabilities");

    const allowedTools = getAllowedRuntimeToolNames(
      RESTAURANT_ORDER_AGENT_V1.capabilities
    );

    expect(allowedTools.has("query_menu_catalog")).toBe(true);
    expect(allowedTools.has("check_item_stock")).toBe(true);
    expect(allowedTools.has("place_order")).toBe(true);
    expect(allowedTools.has("apply_promo_code")).toBe(true);
  });
});
