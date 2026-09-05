import type { Dispatch, SetStateAction } from "react";

import type {
  Agent,
  AgentIdeState,
  AgentReadiness,
} from "@/types/agent";

export type AgentIdeContext = {
  agent: Agent;
  ideState: AgentIdeState | null;
  readiness: AgentReadiness | null;
  setAgent: Dispatch<SetStateAction<Agent | null>>;
  refreshIdeState: () => Promise<void>;
};
