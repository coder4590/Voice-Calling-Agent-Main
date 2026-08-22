import {
  Activity, BarChart3, Bot, Brain, ClipboardList, FileText,
  Headphones, Layers3, Megaphone, Mic2, Package, Phone, Play,
  Rocket, Settings2, ShieldCheck, ShoppingCart, UsersRound,
  UtensilsCrossed, Wrench, Zap,
} from "lucide-react";
import { NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { getAgent, getAgentReadiness } from "@/api/agents";
import type { Agent, AgentReadiness } from "@/types/agent";

type AgentNavGroup = {
  label: string;
  items: readonly [string, string, typeof Bot][];
};

const coreGroups: readonly AgentNavGroup[] = [
  {
    label: "Build",
    items: [
      ["Overview", "", Bot], ["Behavior", "behavior", Brain],
      ["Voice & Language", "voice", Mic2], ["Knowledge", "knowledge", Layers3],
      ["Tools & Integrations", "tools", Wrench], ["Phone Numbers", "phone-numbers", Phone],
      ["Testing", "testing", Play], ["Deployments", "deployments", Rocket],
    ],
  },
  {
    label: "Operate",
    items: [
      ["Calls", "calls", Phone], ["Transcripts", "transcripts", FileText],
      ["Recordings", "recordings", Headphones], ["Outcomes", "outcomes", Zap],
      ["Analytics", "analytics", BarChart3], ["Usage", "usage", Activity],
      ["Logs", "logs", ShieldCheck],
    ],
  },
  {
    label: "Agent",
    items: [["Settings", "settings", Settings2]],
  },
];

const restaurantBusinessGroup: AgentNavGroup = {
  label: "Business Operations",
  items: [
    ["Menu & Dishes", "business/menu", UtensilsCrossed],
    ["Orders", "business/orders", ShoppingCart],
    ["Kitchen", "business/kitchen", ClipboardList],
    ["Customers", "business/customers", UsersRound],
    ["Order Automation", "business/automation", Zap],
    ["Business Analytics", "business/analytics", BarChart3],
    ["Promotions", "business/promotions", Megaphone],
    ["Products & Inventory", "business/inventory", Package],
  ],
};

function isBusinessOperator(agent: Agent) {
  const key = agent.agentTypeKey.toLowerCase();
  return (
    key.includes("restaurant") ||
    key.includes("ordering") ||
    key.includes("food") ||
    key.includes("booking") ||
    key.includes("appointment") ||
    key.includes("sales")
  );
}

export function AgentWorkspacePage() {
  const { agentId } = useParams();
  const navigate = useNavigate();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [readiness, setReadiness] = useState<AgentReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!agentId) return;
    let cancelled = false;

    Promise.all([getAgent(agentId), getAgentReadiness(agentId)])
      .then(([loadedAgent, loadedReadiness]) => {
        if (cancelled) return;
        setAgent(loadedAgent);
        setReadiness(loadedReadiness);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load agent.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [agentId]);

  if (loading) {
    return (
      <div className="workspace-loading">
        <span className="spin"><Activity size={22} /></span>
        <span>Loading agent workspace...</span>
      </div>
    );
  }

  if (error || !agent || !agentId) {
    return (
      <div className="workspace-loading error-state">
        <ShieldCheck size={24} />
        <span>{error || "Agent not found."}</span>
        <button className="secondary-button" type="button" onClick={() => navigate("/app/agents")}>
          Back to agents
        </button>
      </div>
    );
  }

  const groups = isBusinessOperator(agent)
    ? [coreGroups[0], restaurantBusinessGroup, coreGroups[1], coreGroups[2]]
    : [...coreGroups];

  return (
    <div className="agent-workspace">
      <header className="agent-workspace-header">
        <div className="agent-workspace-title">
          <div className="agent-workspace-avatar"><Bot size={21} /></div>
          <div>
            <div className="workspace-breadcrumb">Agents / {agent.name}</div>
            <div className="agent-title-row">
              <h1>{agent.name}</h1>
              <span className={`status-badge ${agent.status}`}><span /> {agent.status}</span>
              <span className="agent-type-chip">{agent.agentTypeKey}:v{agent.agentTypeVersion}</span>
            </div>
          </div>
        </div>
        <div className="agent-workspace-actions">
          <div className={`readiness-chip ${readiness?.ready ? "ready" : "warning"}`}>
            <span /> {readiness?.ready ? "Ready" : "Needs setup"}
          </div>
          <NavLink className="secondary-button" to={`/app/agents/${agentId}/testing`}>
            <Play size={15} /> Test
          </NavLink>
          <NavLink className="primary-button" to={`/app/agents/${agentId}/deployments`}>
            <Rocket size={15} /> Deploy
          </NavLink>
        </div>
      </header>

      <div className="agent-workspace-body">
        <aside className="agent-subnav">
          {groups.map((group) => (
            <section className="agent-nav-group" key={group.label}>
              <div className="agent-subnav-label">{group.label}</div>
              {group.items.map(([label, suffix, Icon]) => (
                <NavLink
                  key={label}
                  end={!suffix}
                  to={suffix ? `/app/agents/${agentId}/${suffix}` : `/app/agents/${agentId}`}
                  className={({ isActive }) => `agent-subnav-item${isActive ? " active" : ""}`}
                >
                  <Icon size={15} strokeWidth={1.8} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </section>
          ))}
        </aside>
        <main className="agent-workspace-content">
          <Outlet context={{ agent, readiness, setAgent }} />
        </main>
      </div>
    </div>
  );
}
