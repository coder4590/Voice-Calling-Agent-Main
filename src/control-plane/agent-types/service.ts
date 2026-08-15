import { RESTAURANT_ORDER_AGENT_V1 } from "./catalog";
import type { AgentType } from "./types";

const AGENT_TYPES: AgentType[] = [
  RESTAURANT_ORDER_AGENT_V1,
];

export function listAgentTypes(): AgentType[] {
  return AGENT_TYPES.filter((agentType) => agentType.status === "active");
}

export function findAgentType(
  key: string,
  version: number
): AgentType | null {
  return (
    AGENT_TYPES.find(
      (agentType) =>
        agentType.key === key &&
        agentType.version === version
    ) ?? null
  );
}