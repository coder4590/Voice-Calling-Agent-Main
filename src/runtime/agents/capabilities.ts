import type { AgentCapability } from "../../control-plane/agent-types/types";

const TOOL_CAPABILITIES: Record<string, AgentCapability[]> = {
  query_menu_catalog: ["menu.read"],
  check_item_stock: ["inventory.check"],
  place_order: ["order.create", "order.update"],
  apply_promo_code: ["promotion.apply"],
  search_knowledge: ["knowledge.search"],
};

export function getCapabilitiesForTool(
  toolName: string,
  args: Record<string, unknown> = {}
): AgentCapability[] {
  if (toolName === "place_order") {
    return args.is_order_update === true
      ? ["order.update"]
      : ["order.create"];
  }

  return TOOL_CAPABILITIES[toolName] ?? [];
}

export function getAllowedRuntimeToolNames(
  capabilities: AgentCapability[]
): Set<string> {
  const allowed = new Set<string>();

  for (const [toolName, requiredCapabilities] of Object.entries(
    TOOL_CAPABILITIES
  )) {
    if (
      requiredCapabilities.some((capability) =>
        capabilities.includes(capability)
      )
    ) {
      allowed.add(toolName);
    }
  }

  return allowed;
}

export function canAgentUseTool(
  capabilities: AgentCapability[],
  toolName: string,
  args: Record<string, unknown> = {}
): boolean {
  const requiredCapabilities = getCapabilitiesForTool(
    toolName,
    args
  );

  if (requiredCapabilities.length === 0) {
    return false;
  }

  return requiredCapabilities.every((capability) =>
    capabilities.includes(capability)
  );
}