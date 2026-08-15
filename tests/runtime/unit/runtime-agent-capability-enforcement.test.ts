import { describe, expect, it } from "vitest";
import { canAgentUseTool } from "../../../src/runtime/agents/capabilities";

describe("Runtime capability enforcement", () => {
  const capabilities = [
    "menu.read",
    "inventory.check",
    "order.create",
    "order.update",
    "promotion.apply",
  ] as const;

  it("allows every declared restaurant capability", () => {
    expect(
      canAgentUseTool([...capabilities], "query_menu_catalog")
    ).toBe(true);

    expect(
      canAgentUseTool([...capabilities], "check_item_stock")
    ).toBe(true);

    expect(
      canAgentUseTool([...capabilities], "place_order", {
        is_order_update: false,
      })
    ).toBe(true);

    expect(
      canAgentUseTool([...capabilities], "place_order", {
        is_order_update: true,
      })
    ).toBe(true);

    expect(
      canAgentUseTool([...capabilities], "apply_promo_code")
    ).toBe(true);
  });

  it("blocks undeclared billing and POS tools", () => {
    expect(
      canAgentUseTool([...capabilities], "check_tenant_subscription")
    ).toBe(false);

    expect(
      canAgentUseTool([...capabilities], "get_billing_plans_info")
    ).toBe(false);

    expect(
      canAgentUseTool([...capabilities], "get_pos_kitchen_status")
    ).toBe(false);
  });

  it("blocks an order update when only order.create exists", () => {
    expect(
      canAgentUseTool(
        ["order.create"],
        "place_order",
        { is_order_update: true }
      )
    ).toBe(false);
  });

  it("allows a new order when only order.create exists", () => {
    expect(
      canAgentUseTool(
        ["order.create"],
        "place_order",
        { is_order_update: false }
      )
    ).toBe(true);
  });
});