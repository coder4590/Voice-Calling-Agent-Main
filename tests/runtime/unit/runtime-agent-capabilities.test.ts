import { describe, expect, it } from "vitest";
import {
  canAgentUseTool,
  getAllowedRuntimeToolNames,
  getCapabilitiesForTool,
} from "../../../src/runtime/agents/capabilities";

const restaurantCapabilities = [
  "menu.read",
  "inventory.check",
  "order.create",
  "order.update",
  "promotion.apply",
] as const;

describe("Runtime agent capabilities", () => {
  it("maps menu capability to menu tool", () => {
    expect(
      getCapabilitiesForTool("query_menu_catalog")
    ).toEqual(["menu.read"]);
  });

  it("maps inventory capability to stock tool", () => {
    expect(
      getCapabilitiesForTool("check_item_stock")
    ).toEqual(["inventory.check"]);
  });

  it("requires order.create for new orders", () => {
    expect(
      getCapabilitiesForTool("place_order", {
        is_order_update: false,
      })
    ).toEqual(["order.create"]);
  });

  it("requires order.update for modified orders", () => {
    expect(
      getCapabilitiesForTool("place_order", {
        is_order_update: true,
      })
    ).toEqual(["order.update"]);
  });

  it("maps promotion capability to promo tool", () => {
    expect(
      getCapabilitiesForTool("apply_promo_code")
    ).toEqual(["promotion.apply"]);
  });

  it("does not expose tools without a declared capability", () => {
    const allowed = getAllowedRuntimeToolNames(
      [...restaurantCapabilities]
    );

    expect(allowed.has("query_menu_catalog")).toBe(true);
    expect(allowed.has("check_item_stock")).toBe(true);
    expect(allowed.has("place_order")).toBe(true);
    expect(allowed.has("apply_promo_code")).toBe(true);

    expect(allowed.has("check_tenant_subscription")).toBe(false);
    expect(allowed.has("get_billing_plans_info")).toBe(false);
    expect(allowed.has("get_pos_kitchen_status")).toBe(false);
  });

  it("enforces a declared capability", () => {
    expect(
      canAgentUseTool(
        [...restaurantCapabilities],
        "query_menu_catalog"
      )
    ).toBe(true);
  });

  it("rejects an undeclared tool", () => {
    expect(
      canAgentUseTool(
        [...restaurantCapabilities],
        "check_tenant_subscription"
      )
    ).toBe(false);
  });

  it("rejects order update without order.update", () => {
    expect(
      canAgentUseTool(
        ["order.create"],
        "place_order",
        { is_order_update: true }
      )
    ).toBe(false);
  });
});