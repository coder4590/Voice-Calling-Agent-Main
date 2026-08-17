import type { AgentStatus } from "./types";

const ALLOWED_TRANSITIONS: Record<
  AgentStatus,
  readonly AgentStatus[]
> = {
  draft: ["active", "archived"],
  active: ["paused", "archived"],
  paused: ["active", "archived"],
  archived: [],
};

export function canTransitionAgentStatus(
  from: AgentStatus,
  to: AgentStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidAgentStatusTransition(
  from: AgentStatus,
  to: AgentStatus
): void {
  if (from === to) {
    return;
  }

  if (!canTransitionAgentStatus(from, to)) {
    throw new Error(
      `Invalid agent status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedAgentStatusTransitions(
  status: AgentStatus
): readonly AgentStatus[] {
  return ALLOWED_TRANSITIONS[status];
}